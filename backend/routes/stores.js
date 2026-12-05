import crypto from 'crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import { supabase } from '../config/supabase.js';
import { getJwtSecret, requireAuth } from '../middleware/authMiddleware.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { sendTeamInviteEmail } from '../services/emailService.js';
import { upsertUser, sanitizeUser } from '../services/userStore.js';
import {
  resolveCashfreeCredentials,
  testCashfreeCredentials,
} from '../services/cashfreeService.js';
import {
  appendStoreLog,
  dispatchStoreWebhooks,
  ensureMerchantStore,
  fetchStoreWorkspaceBundle,
  getAllStoreModuleConfigs,
  sanitizePaymentGatewaysForClient,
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

    let savedModule = null;
    if (body.moduleKey && ALLOWED_MODULES.has(body.moduleKey) && store?.id) {
      const upserted = await upsertStoreModuleConfig(store.id, body.moduleKey, body.configJson || {});
      if (upserted) {
        savedModule =
          body.moduleKey === 'payment_gateways'
            ? sanitizePaymentGatewaysForClient(upserted.config_json)
            : upserted.config_json;
      }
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
      ...(savedModule ? { moduleKey: body.moduleKey, moduleConfig: savedModule } : {}),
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

function getClientAppUrl() {
  return (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim().replace(/\/+$/, '');
}

function normalizeTeamRole(rawRole = 'VIEWER') {
  const r = String(rawRole || 'VIEWER').trim().toUpperCase();
  const roleMap = {
    OWNER: 'OWNER',
    ADMIN: 'ADMIN',
    OPERATIONS: 'OPERATIONS',
    FINANCE: 'FINANCE',
    STAFF: 'OPERATIONS',
    DEVELOPER: 'ADMIN',
    VIEWER: 'VIEWER',
  };
  return roleMap[r] || 'VIEWER';
}

async function issueAndSendTeamInvite({ store, member, inviter }) {
  const inviteToken = jwt.sign(
    {
      type: 'team_invite',
      memberId: member.id,
      storeId: store.id,
      email: member.email,
      name: member.name,
      role: member.role,
    },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
  const inviteUrl = `${getClientAppUrl()}/accept-invite?token=${encodeURIComponent(inviteToken)}`;
  const mailResult = await sendTeamInviteEmail({
    toEmail: member.email,
    inviteeName: member.name,
    inviterName: inviter?.name || inviter?.email || 'Store Owner',
    storeName: store.store_name || 'CheetahCheckout Store',
    role: member.role,
    inviteUrl,
  });
  return { inviteUrl, emailSent: Boolean(mailResult?.emailSent), mailReason: mailResult?.reason || '' };
}

// POST /api/stores/team — Invite team member in store_team_members & send email invitation
router.post(
  '/team',
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await ensureMerchantStore(req.user);
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const role = normalizeTeamRole(req.body?.role);

    if (!name || !email) {
      throw new AppError('Member name and email are required.', { statusCode: 400, code: 'VALIDATION_ERROR' });
    }

    const { data: existing } = await supabase
      .from('store_team_members')
      .select('id, name, email, role, status, created_at')
      .eq('store_id', store.id)
      .eq('email', email)
      .maybeSingle();

    let memberRow = existing;
    if (existing) {
      const { data: updated, error: updErr } = await supabase
        .from('store_team_members')
        .update({ name, role, ...(existing.status === 'DISABLED' ? { status: 'INVITED' } : {}) })
        .eq('id', existing.id)
        .select('id, name, email, role, status, created_at')
        .single();
      if (updErr) throw updErr;
      memberRow = updated;
    } else {
      const { data: inserted, error } = await supabase
        .from('store_team_members')
        .insert({
          store_id: store.id,
          name,
          email,
          role,
          status: 'INVITED',
        })
        .select('id, name, email, role, status, created_at')
        .single();
      if (error) throw error;
      memberRow = inserted;
    }

    const inviteRes = await issueAndSendTeamInvite({
      store,
      member: memberRow,
      inviter: req.user,
    });

    await appendStoreLog(store.id, {
      logType: 'activity',
      eventName: `Invited team user ${email} (${role})`,
      actorEmail: req.user.email,
      payload: { emailSent: inviteRes.emailSent },
    });

    const initials = name
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    return res.status(existing ? 200 : 201).json({
      success: true,
      emailSent: inviteRes.emailSent,
      inviteUrl: inviteRes.inviteUrl,
      message: inviteRes.emailSent
        ? `Invitation email sent to ${email}.`
        : `Invite created for ${email} (SMTP skipped — copy invite link manually).`,
      member: {
        id: memberRow.id,
        initials,
        name: memberRow.name,
        email: memberRow.email,
        role: memberRow.role,
        status: memberRow.status,
        lastLogin: memberRow.status === 'ACTIVE' ? 'Active' : 'Invited',
        inviteUrl: inviteRes.inviteUrl,
      },
    });
  })
);

// POST /api/stores/team/:id/resend — Resend team invitation email
router.post(
  '/team/:id/resend',
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await ensureMerchantStore(req.user);
    const { data: memberRow, error } = await supabase
      .from('store_team_members')
      .select('id, name, email, role, status')
      .eq('id', req.params.id)
      .eq('store_id', store.id)
      .maybeSingle();

    if (error) throw error;
    if (!memberRow) {
      throw new AppError('Team member not found.', { statusCode: 404, code: 'NOT_FOUND' });
    }

    const inviteRes = await issueAndSendTeamInvite({
      store,
      member: memberRow,
      inviter: req.user,
    });

    await appendStoreLog(store.id, {
      logType: 'activity',
      eventName: `Resent invitation to ${memberRow.email}`,
      actorEmail: req.user.email,
    });

    return res.json({
      success: true,
      emailSent: inviteRes.emailSent,
      inviteUrl: inviteRes.inviteUrl,
      message: inviteRes.emailSent
        ? `Invitation email re-sent to ${memberRow.email}.`
        : `Invite link generated for ${memberRow.email} (SMTP unavailable).`,
    });
  })
);

// PATCH /api/stores/team/:id — Update team member role or status
router.patch(
  '/team/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await ensureMerchantStore(req.user);
    const patch = {};
    if (req.body?.role) patch.role = normalizeTeamRole(req.body.role);
    if (['ACTIVE', 'INVITED', 'DISABLED'].includes(String(req.body?.status || '').toUpperCase())) {
      patch.status = String(req.body.status).toUpperCase();
    }

    const { data, error } = await supabase
      .from('store_team_members')
      .update(patch)
      .eq('id', req.params.id)
      .eq('store_id', store.id)
      .select('id, name, email, role, status')
      .single();

    if (error) throw error;

    await appendStoreLog(store.id, {
      logType: 'activity',
      eventName: `Updated role/status for ${data.email} (${data.role})`,
      actorEmail: req.user.email,
    });

    return res.json({ success: true, member: data });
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

// POST /api/stores/payment-gateways/test — Live multi-tenant Cashfree Sandbox/Production credential check
router.post(
  '/payment-gateways/test',
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await ensureMerchantStore(req.user);
    if (!store?.id) {
      throw new AppError('Store not found.', { statusCode: 404, code: 'STORE_NOT_FOUND' });
    }

    const gatewayId = String(req.body?.gatewayId || 'cashfree').toLowerCase();
    if (gatewayId !== 'cashfree') {
      return res.json({
        success: true,
        connected: Boolean(req.body?.keyId),
        environment: req.body?.environment || 'SANDBOX',
        message: `${gatewayId} configuration saved.`,
      });
    }

    const configs = await getAllStoreModuleConfigs(store.id);
    const resolved = resolveCashfreeCredentials(store, configs);

    const inputAppId = String(req.body?.keyId || '').trim();
    const inputSecretRaw = String(req.body?.keySecret || '').trim();
    const inputSecret = inputSecretRaw && !inputSecretRaw.includes('••••') ? inputSecretRaw : '';
    const inputEnv = req.body?.environment
      ? String(req.body.environment).toUpperCase() === 'PRODUCTION'
        ? 'PRODUCTION'
        : 'SANDBOX'
      : resolved.environment;

    const appId = inputAppId || resolved.appId;
    const secretKey = inputSecret || (!inputAppId || inputAppId === resolved.appId ? resolved.secretKey : '');
    const source = inputAppId && inputSecret ? 'store_input' : resolved.source;

    if (!appId || !secretKey) {
      throw new AppError(
        'Enter your Cashfree Sandbox App ID & Secret Key (or clear App ID to use platform sandbox credentials).',
        { statusCode: 400, code: 'CASHFREE_CREDENTIALS_REQUIRED' }
      );
    }

    const result = await testCashfreeCredentials({ appId, secretKey, environment: inputEnv });

    const payCfg = configs.payment_gateways || { gateways: [] };
    const prevGateways = Array.isArray(payCfg.gateways) ? payCfg.gateways : [];
    const nextGateways = prevGateways.map((gw) =>
      gw.id === 'cashfree'
        ? {
            ...gw,
            ...(inputAppId ? { keyId: inputAppId } : {}),
            ...(inputSecret ? { keySecret: inputSecret } : {}),
            environment: inputEnv,
            lastTestedAt: new Date().toISOString(),
            lastTestOk: result.connected,
            lastTestMessage: result.message,
          }
        : gw
    );

    await upsertStoreModuleConfig(store.id, 'payment_gateways', {
      ...payCfg,
      gateways: nextGateways,
    });

    await appendStoreLog(store.id, {
      logType: 'activity',
      eventName: `Tested Cashfree (${result.environment}) connection: ${result.connected ? 'OK' : 'FAILED'}`,
      actorEmail: req.user.email,
      statusCode: result.connected ? 200 : 400,
      payload: {
        environment: result.environment,
        source,
        connected: result.connected,
      },
    });

    return res.json({
      success: true,
      source,
      ...result,
    });
  })
);

export default router;
