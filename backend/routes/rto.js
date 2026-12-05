import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import {
  fetchShopifyRtoCollections,
  getAwbSampleCsvForUser,
  getRtoConfigForUser,
  saveRtoConfigForUser,
  searchShopifyRtoCustomers,
  syncAwbCsvToShopifyOrders,
} from '../services/rtoService.js';

const router = express.Router();

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await getRtoConfigForUser(req.user);
    return res.json({ success: true, ...result });
  })
);

router.put(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const config = await saveRtoConfigForUser(req.user, req.body || {});
    return res.json({ success: true, config });
  })
);

router.post(
  '/collections/sync',
  requireAuth,
  asyncHandler(async (req, res) => {
    const collections = await fetchShopifyRtoCollections(req.user.id);
    return res.json({ success: true, collections });
  })
);

router.get(
  '/customers',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await searchShopifyRtoCustomers(req.user, req.query.q || '');
    return res.json({ success: true, ...result });
  })
);

router.get(
  '/awb-sample',
  requireAuth,
  asyncHandler(async (req, res) => {
    const csv = await getAwbSampleCsvForUser(req.user);
    return res.json({ success: true, csv });
  })
);

router.post(
  '/awb-sync',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await syncAwbCsvToShopifyOrders(req.user, {
      fileName: req.body?.fileName,
      csvText: req.body?.csvText,
    });
    return res.json({ success: true, ...result });
  })
);

export default router;
