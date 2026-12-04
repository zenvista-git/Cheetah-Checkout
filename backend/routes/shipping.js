import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import {
  addShippingZoneRule,
  deleteShippingRateRule,
  deleteShippingZoneRule,
  getShippingProfileById,
  getShippingProfiles,
  saveShippingRateRule,
  toggleShippingRateRule,
} from '../services/shopifyShippingService.js';

const router = express.Router();

router.get(
  '/profiles',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await getShippingProfiles(req.user, false);
    return res.json({
      success: true,
      shopifyConnected: result.shopifyConnected,
      lastSyncedAt: result.lastSyncedAt,
      profiles: result.profiles,
    });
  })
);

router.post(
  '/sync',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await getShippingProfiles(req.user, true);
    return res.json({
      success: true,
      shopifyConnected: result.shopifyConnected,
      lastSyncedAt: result.lastSyncedAt,
      profiles: result.profiles,
    });
  })
);

router.get(
  '/profiles/:profileId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await getShippingProfileById(req.user, req.params.profileId);
    return res.json({ success: true, ...result });
  })
);

router.post(
  '/profiles/:profileId/zones',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await addShippingZoneRule(req.user, req.params.profileId, req.body || {});
    return res.status(201).json({ success: true, ...result });
  })
);

router.delete(
  '/profiles/:profileId/zones/:zoneId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await deleteShippingZoneRule(req.user, req.params.profileId, req.params.zoneId);
    return res.json({ success: true, ...result });
  })
);

router.post(
  '/profiles/:profileId/zones/:zoneId/rates',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await saveShippingRateRule(
      req.user,
      req.params.profileId,
      req.params.zoneId,
      req.body || {}
    );
    return res.json({ success: true, ...result });
  })
);

router.patch(
  '/profiles/:profileId/zones/:zoneId/rates/:rateId/toggle',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await toggleShippingRateRule(
      req.user,
      req.params.profileId,
      req.params.zoneId,
      req.params.rateId
    );
    return res.json({ success: true, ...result });
  })
);

router.delete(
  '/profiles/:profileId/zones/:zoneId/rates/:rateId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await deleteShippingRateRule(
      req.user,
      req.params.profileId,
      req.params.zoneId,
      req.params.rateId
    );
    return res.json({ success: true, ...result });
  })
);

export default router;
