import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import {
  bulkUpdateShopifyCoupons,
  deleteShopifyCoupon,
  listShopifyCoupons,
  saveShopifyCoupon,
  toggleShopifyCouponField,
} from '../services/shopifyDiscountService.js';

const router = express.Router();

// GET /api/coupons — Live Shopify discountNodes + checkout visibility overrides
router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await listShopifyCoupons(req.user, {
      search: req.query.search || '',
      statusTab: req.query.statusTab || 'all',
      discountType: req.query.discountType || 'all',
      source: req.query.source || 'all',
      sortBy: req.query.sortBy || 'created_at',
      sortDir: req.query.sortDir || 'desc',
      fromDate: req.query.fromDate || '',
      toDate: req.query.toDate || '',
      page: Number(req.query.page || 1),
      limit: Number(req.query.limit || 10),
    });
    return res.json({ success: true, ...result });
  })
);

// POST /api/coupons — Create or update Shopify discount + persist checkout rules
router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await saveShopifyCoupon(req.user, req.body || {});
    return res.status(201).json(result);
  })
);

// PATCH /api/coupons/:id/toggle — Toggle active (Shopify) or visibleInCheckout (DB)
router.patch(
  '/:id/toggle',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = decodeURIComponent(req.params.id);
    const field = req.body?.field === 'visibleInCheckout' ? 'visibleInCheckout' : 'active';
    const result = await toggleShopifyCouponField(req.user, id, field);
    return res.json(result);
  })
);

// POST /api/coupons/bulk — Bulk activate, deactivate, or delete coupons
router.post(
  '/bulk',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await bulkUpdateShopifyCoupons(
      req.user,
      Array.isArray(req.body?.ids) ? req.body.ids : [],
      req.body?.action
    );
    return res.json(result);
  })
);

// DELETE /api/coupons/:id — Delete discount from Shopify
router.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = decodeURIComponent(req.params.id);
    const result = await deleteShopifyCoupon(req.user, id);
    return res.json(result);
  })
);

export default router;
