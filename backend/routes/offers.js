import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import {
  appendStoreLog,
  ensureMerchantStore,
  getAllStoreModuleConfigs,
  upsertStoreModuleConfig,
} from '../services/storeService.js';

const router = express.Router();

// GET /api/offers?search=&statusTab=&scope=
router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await ensureMerchantStore(req.user);
    if (!store || store.missingSchema) {
      return res.json({ success: true, offers: [] });
    }
    const configs = await getAllStoreModuleConfigs(store.id);
    const list = Array.isArray(configs.payment_offers?.items) ? configs.payment_offers.items : [];

    const q = String(req.query.search || '').trim().toLowerCase();
    const statusTab = req.query.statusTab || 'all';
    const scope = req.query.scope || 'all';
    const fromMs = req.query.fromDate ? new Date(`${req.query.fromDate}T00:00:00`).getTime() : null;
    const toMs = req.query.toDate ? new Date(`${req.query.toDate}T23:59:59.999`).getTime() : null;

    const filtered = list.filter((o) => {
      if (statusTab === 'active' && !o.active) return false;
      if (statusTab === 'inactive' && o.active) return false;
      if (scope !== 'all' && o.applyScope !== scope) return false;
      if (q && !o.code.toLowerCase().includes(q) && !(o.customTitle || '').toLowerCase().includes(q)) {
        return false;
      }
      if (o.createdAtIso) {
        const ms = new Date(o.createdAtIso).getTime();
        if (fromMs !== null && !Number.isNaN(fromMs) && !Number.isNaN(ms) && ms < fromMs) return false;
        if (toMs !== null && !Number.isNaN(toMs) && !Number.isNaN(ms) && ms > toMs) return false;
      }
      return true;
    });

    return res.json({ success: true, offers: filtered });
  })
);

// POST /api/offers — Create or update payment offer rule
router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await ensureMerchantStore(req.user);
    if (!store?.id) throw new AppError('Store not found.', { statusCode: 404, code: 'STORE_NOT_FOUND' });

    const payload = req.body || {};
    const cleanCode = String(payload.code || '').trim().toUpperCase();
    if (!cleanCode) {
      throw new AppError('Discount code is required.', { statusCode: 400, code: 'VALIDATION_ERROR' });
    }

    const configs = await getAllStoreModuleConfigs(store.id);
    const list = Array.isArray(configs.payment_offers?.items) ? [...configs.payment_offers.items] : [];
    const idx = payload.id ? list.findIndex((o) => o.id === payload.id) : -1;

    let saved;
    if (idx >= 0) {
      saved = { ...list[idx], ...payload, code: cleanCode };
      list[idx] = saved;
    } else {
      saved = {
        ...payload,
        id: `po-${Date.now()}`,
        code: cleanCode,
        orders: 0,
        grossSales: 0,
        discountAmount: 0,
        netSales: 0,
        active: payload.active !== undefined ? Boolean(payload.active) : true,
        createdAtIso: new Date().toISOString(),
      };
      list.unshift(saved);
    }

    await upsertStoreModuleConfig(store.id, 'payment_offers', { items: list });
    await appendStoreLog(store.id, {
      logType: 'activity',
      eventName: `Saved payment offer ${cleanCode}`,
      actorEmail: req.user.email,
    });

    return res.status(idx >= 0 ? 200 : 201).json({ success: true, offer: saved });
  })
);

// PATCH /api/offers/:id/toggle
router.patch(
  '/:id/toggle',
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await ensureMerchantStore(req.user);
    const configs = await getAllStoreModuleConfigs(store.id);
    const list = Array.isArray(configs.payment_offers?.items) ? [...configs.payment_offers.items] : [];
    const target = list.find((o) => o.id === req.params.id);
    if (!target) {
      throw new AppError('Payment offer not found.', { statusCode: 404, code: 'NOT_FOUND' });
    }
    target.active = !target.active;
    await upsertStoreModuleConfig(store.id, 'payment_offers', { items: list });
    return res.json({ success: true, offer: target });
  })
);

// DELETE /api/offers/:id
router.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await ensureMerchantStore(req.user);
    const configs = await getAllStoreModuleConfigs(store.id);
    const list = (configs.payment_offers?.items || []).filter((o) => o.id !== req.params.id);
    await upsertStoreModuleConfig(store.id, 'payment_offers', { items: list });
    return res.json({ success: true });
  })
);

export default router;
