import crypto from 'crypto';
import express from 'express';
import { supabase } from '../config/supabase.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { upsertUser, sanitizeUser } from '../services/userStore.js';
import {
  appendStoreLog,
  dispatchStoreWebhooks,
  ensureMerchantStore,
  fetchStoreWorkspaceBundle,
  getAllStoreModuleConfigs,
  sanitizeStoreForClient,
  updateMerchantStoreProfile,
  upsertStoreModuleConfig,
} from '../services/storeService.js';

const router = express.Router();

const ALLOWED_MODULES = new Set([
  'customization',
  'rto_suite',
  'payment_gateways',
  'payment_offers',
  'upsell_rules',
  'shipping_rules',
  'coupon_overrides',
  'tax_overrides',
  'business_details',
  'integrations',
]);

// GET /api/stores/me — Returns sanitized store + module configs + logs/keys/team/billing
router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const bundle = await fetchStoreWorkspaceBundle(req.user);
    return res.json({
      success: true,
      ...bundle,
    });
  })
);

// PATCH /api/stores/me — Update store metadata & optional module config
router.patch(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const store = await ensureMerchantStore(req.user);

    const cleanDomain = String(body.storeDomain || body.shopifyDomain || body.customDomain || '')
      .trim()
      .toLowerCase();
    const cleanPhone = String(body.phone || '').trim();
    const cleanName = String(body.name || body.storeName || '').trim();

    const userUpdates = { email: req.user.email };
    if (cleanDomain) userUpdates.store_domain = cleanDomain;
    if (cleanPhone) userUpdates.phone = cleanPhone;
    if (cleanName) userUpdates.name = cleanName;

    const updatedUser = await upsertUser(userUpdates);
    const updatedStore = await updateMerchantStoreProfile(req.user.id, {
      storeName: body.storeName ?? cleanName,
      shopifyDomain: body.shopifyDomain,
      customDomain: body.customDomain,
      storeDomain: cleanDomain || undefined,
      originState: body.originState,
      taxesIncluded: body.taxesIncluded,
      taxOnShipping: body.taxOnShipping,
    });

    if (body.moduleKey && ALLOWED_MODULES.has(body.moduleKey) && store?.id) {
      await upsertStoreModuleConfig(store.id, body.moduleKey, body.configJson || {});
    }

    if (store?.id && body.activityLabel) {
      await appendStoreLog(store.id, {
        logType: 'activity',
        eventName: String(body.activityLabel),
        actorEmail: req.user.email,
      });
    }

    return res.json({
      success: true,
      user: sanitizeUser(updatedUser),
      store: sanitizeStoreForClient(updatedStore || store),
    });
  })
);

// POST /api/stores/api-keys — Generate cryptographically random merchant API key & persist SHA-256 hash
router.post(
  '/api-keys',
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await ensureMerchantStore(req.user);
    if (!store?.id) throw new AppError('Store not found.', { statusCode: 404, code: 'STORE_NOT_FOUND' });

    const label = String(req.body?.label || 'Server-to-Server API Key').trim();
    const rawKey = `ck_live_${crypto.randomBytes(20).toString('hex')}`;
    const keyPrefix = rawKey.slice(0, 16);
    const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');

    const { data, error } = await supabase
      .from('store_api_keys')
      .insert({
        store_id: store.id,
        label,
        key_prefix: keyPrefix,
        key_hash: keyHash,
        is_active: true,
      })
      .select('id, label, key_prefix, is_active, created_at')
      .single();

    if (error) throw error;

    await appendStoreLog(store.id, {
      logType: 'activity',
      eventName: `Generated API key (${label})`,
      actorEmail: req.user.email,
    });

    return res.status(201).json({
      success: true,
      apiKey: {
        id: data.id,
        label: data.label,
        publicKey: rawKey, // returned once upon creation
        createdAt: new Date(data.created_at).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }),
      },
    });
  })
);

// DELETE /api/stores/api-keys/:id
router.delete(
  '/api-keys/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await ensureMerchantStore(req.user);
    const { error } = await supabase
      .from('store_api_keys')
      .delete()
      .eq('id', req.params.id)
      .eq('store_id', store.id);
    if (error) throw error;

    await appendStoreLog(store.id, {
      logType: 'activity',
      eventName: 'Revoked API key',
      actorEmail: req.user.email,
    });
    return res.json({ success: true });
  })
);

// POST /api/stores/team — Add team member in store_team_members
router.post(
  '/team',
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await ensureMerchantStore(req.user);
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const rawRole = String(req.body?.role || 'VIEWER').trim().toUpperCase();
    const roleMap = {
      OWNER: 'OWNER',
      ADMIN: 'ADMIN',
      OPERATIONS: 'OPERATIONS',
      FINANCE: 'FINANCE',
      STAFF: 'OPERATIONS',
      VIEWER: 'VIEWER',
    };
    const role = roleMap[rawRole] || 'VIEWER';

    if (!name || !email) {
      throw new AppError('Member name and email are required.', { statusCode: 400, code: 'VALIDATION_ERROR' });
    }

    const { data, error } = await supabase
      .from('store_team_members')
      .insert({
        store_id: store.id,
        name,
        email,
        role,
        status: 'ACTIVE',
      })
      .select('id, name, email, role, status, created_at')
      .single();

    if (error) throw error;

    await appendStoreLog(store.id, {
      logType: 'activity',
      eventName: `Added team user (${email})`,
      actorEmail: req.user.email,
    });

    const initials = name
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    return res.status(201).json({
      success: true,
      member: {
        id: data.id,
        initials,
        name: data.name,
        email: data.email,
        role: data.role,
        lastLogin: 'Invited',
      },
    });
  })
);

// DELETE /api/stores/team/:id
router.delete(
  '/team/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await ensureMerchantStore(req.user);
    const { error } = await supabase
      .from('store_team_members')
      .delete()
      .eq('id', req.params.id)
      .eq('store_id', store.id);
    if (error) throw error;

    await appendStoreLog(store.id, {
      logType: 'activity',
      eventName: 'Removed team user',
      actorEmail: req.user.email,
    });
    return res.json({ success: true });
  })
);

// POST /api/stores/billing/topup
router.post(
  '/billing/topup',
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await ensureMerchantStore(req.user);
    const amount = Number(req.body?.amount || 0);
    if (amount <= 0) {
      throw new AppError('Top-up amount must be positive.', { statusCode: 400, code: 'VALIDATION_ERROR' });
    }

    const nextBalance = Number(store.credits_balance_inr || 0) + amount;
    const { error: updErr } = await supabase
      .from('stores')
      .update({ credits_balance_inr: nextBalance })
      .eq('id', store.id);
    if (updErr) throw updErr;

    const { data: ledgerRow, error: ledErr } = await supabase
      .from('store_billing_ledger')
      .insert({
        store_id: store.id,
        entry_type: 'CREDIT_TOPUP',
        orders_count: 0,
        gmv_inr: 0,
        amount_inr: amount,
        balance_after_inr: nextBalance,
        description: `Credits top-up ₹${amount}`,
      })
      .select('*')
      .single();
    if (ledErr) throw ledErr;

    await appendStoreLog(store.id, {
      logType: 'activity',
      eventName: `Added ₹${amount} checkout credits`,
      actorEmail: req.user.email,
    });

    return res.status(201).json({
      success: true,
      creditsBalance: nextBalance,
      entry: ledgerRow,
    });
  })
);

// POST /api/stores/webhooks/test — Dispatch a real test webhook event and log delivery
router.post(
  '/webhooks/test',
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await ensureMerchantStore(req.user);
    if (!store?.id) {
      throw new AppError('Store not found.', { statusCode: 404, code: 'STORE_NOT_FOUND' });
    }
    const configs = await getAllStoreModuleConfigs(store.id);
    const results = await dispatchStoreWebhooks(store, configs, {
      eventName: req.body?.eventName || 'orders/test_ping',
      statusCode: 200,
      payload: {
        triggeredBy: req.user.email,
        test: true,
        timestamp: new Date().toISOString(),
      },
    });
    return res.json({ success: true, results });
  })
);

export default router;
