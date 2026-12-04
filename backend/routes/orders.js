import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  STORE_PRODUCT_CATALOG,
  addTimelineComment,
  buildFallbackOrderDetails,
  createOrder,
  getOrderDetails,
  listOrders,
  updateOrderStatus,
} from '../services/orderService.js';

const router = express.Router();

// GET /api/orders/catalog/products?q=
router.get('/catalog/products', requireAuth, (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const products = q
    ? STORE_PRODUCT_CATALOG.filter(
        (p) =>
          p.productTitle.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.variantTitle.toLowerCase().includes(q)
      )
    : STORE_PRODUCT_CATALOG;

  res.json({ success: true, products });
});

// GET /api/orders?search=&searchField=&status=&paymentMode=&fulfillmentStatus=&minAmount=&maxAmount=&fromDate=&toDate=&sortBy=&sortDir=&page=1&limit=10
router.get('/', requireAuth, async (req, res) => {
  try {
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
      orders: result.orders,
      pagination: result.pagination,
    });
  } catch (err) {
    console.warn('[orders/list] Error:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to load orders.' });
  }
});

// POST /api/orders
router.post('/', requireAuth, async (req, res) => {
  try {
    const order = await createOrder(req.user, req.body || {});
    return res.status(201).json({ success: true, order });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// GET /api/orders/:orderId
router.get('/:orderId', requireAuth, async (req, res) => {
  try {
    const result = await getOrderDetails(req.user, req.params.orderId);
    if (!result.order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }
    return res.json({
      success: true,
      needsSqlMigration: Boolean(result.missingSchema),
      order: result.order,
    });
  } catch (err) {
    console.warn('[orders/detail] Fallback:', err.message);
    return res.json({
      success: true,
      needsSqlMigration: true,
      order: buildFallbackOrderDetails(req.params.orderId),
    });
  }
});

// POST /api/orders/:orderId/timeline
router.post('/:orderId/timeline', requireAuth, async (req, res) => {
  try {
    const event = await addTimelineComment(req.user, req.params.orderId, req.body?.message);
    return res.status(201).json({ success: true, event });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

// PATCH /api/orders/:orderId (Edit items, shipping, taxes, reason, or fulfillment status)
router.patch('/:orderId', requireAuth, async (req, res) => {
  try {
    const updated = await updateOrderStatus(req.user, req.params.orderId, req.body || {});
    const refreshed = await getOrderDetails(req.user, req.params.orderId);
    return res.json({
      success: true,
      updated,
      order: refreshed?.order || null,
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: err.message });
  }
});

export default router;
