import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import {
  getCustomizationWorkspace,
  resetCustomizationConfig,
  saveCustomizationConfig,
  syncBrandingFromShopify,
} from '../services/customizationService.js';

const router = express.Router();

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await getCustomizationWorkspace(req.user);
    return res.json({ success: true, ...result });
  })
);

router.post(
  '/sync-shopify',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await syncBrandingFromShopify(req.user);
    return res.json({ success: true, ...result });
  })
);

router.put(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const config = await saveCustomizationConfig(req.user, req.body || {});
    return res.json({ success: true, config });
  })
);

router.post(
  '/reset',
  requireAuth,
  asyncHandler(async (req, res) => {
    const config = await resetCustomizationConfig(req.user);
    return res.json({ success: true, config });
  })
);

export default router;
