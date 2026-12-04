import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import {
  addTimelineComment,
  createOrder,
  getOrderDetails,
  listOrders,
  searchProductCatalog,
  updateOrderStatus,
} from '../services/orderService.js';

const router = express.Router();

// GET /api/orders/catalog/products?q= — Live Shopify catalog variants for Edit Order modal
router.get(
  '/catalog/products',
  requireAuth,
  asyncHandler(async (req, res) => {
    const products = await searchProductCatalog(req.user, req.query.q || '');
    return res.json({ success: true, products });
  })
);

// GET /api/orders — Live Shopify Orders ledger with filters, sort & pagination
router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await listOrders(req.user, {
      search: req.query.search || '',
      searchField: req.query.searchField || 'all',
      status: req.query.status || 'all',
      paymentMode: req.query.paymentMode || 'all',
      fulfillmentStatus: req.query.fulfillmentStatus || 'all',
      minAmount: req.query.minAmount || '',
      maxAmount: req.query.maxAmount || '',
      fromDate: req.query.fromDate || '',
      toDate: req.query.toDate || '',
      sortBy: req.query.sortBy || 'created_at',
      sortDir: req.query.sortDir || 'desc',
      page: Number(req.query.page || 1),
      limit: Number(req.query.limit || 10),
    });
    return res.json({
      success: true,
      needsSqlMigration: result.missingSchema,
      shopifyConnected: result.shopifyConnected,
      protectedDataPending: Boolean(result.protectedDataPending),
      notice: result.notice || '',
      orders: result.orders,
      pagination: result.pagination,
    });
  })
);

// POST /api/orders
router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const order = await createOrder(req.user, req.body || {});
    return res.status(201).json({ success: true, order });
  })
);

// GET /api/orders/:orderId — Live Shopify Order Detail view
router.get(
  '/:orderId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await getOrderDetails(req.user, req.params.orderId);
    if (!result.order) {
      return res.status(404).json({ success: false, message: 'Order not found on Shopify.' });
    }
    return res.json({
      success: true,
      needsSqlMigration: Boolean(result.missingSchema),
      order: result.order,
    });
  })
);

// POST /api/orders/:orderId/timeline — Append staff comment to Shopify order note
router.post(
  '/:orderId/timeline',
  requireAuth,
  asyncHandler(async (req, res) => {
    const event = await addTimelineComment(req.user, req.params.orderId, req.body?.message);
    return res.status(201).json({ success: true, event });
  })
);

// PATCH /api/orders/:orderId — Commit Edit Order / Fulfillment directly on Shopify
router.patch(
  '/:orderId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const updated = await updateOrderStatus(req.user, req.params.orderId, req.body || {});
    const refreshed = await getOrderDetails(req.user, req.params.orderId);
    return res.json({
      success: true,
      updated,
      order: refreshed?.order || null,
    });
  })
);

export default router;
