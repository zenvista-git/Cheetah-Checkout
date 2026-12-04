import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import {
  getRtoConfigForUser,
  saveRtoConfigForUser,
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
