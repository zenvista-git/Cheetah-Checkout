import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import {
  addAbandonedComment,
  getAbandonedCheckoutDetails,
  listAbandonedCheckouts,
  triggerAbandonedNudge,
} from '../services/abandonedService.js';

const router = express.Router();

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await listAbandonedCheckouts(req.user, {
      search: req.query.search || '',
      searchField: req.query.searchField || 'all',
      sessionState: req.query.sessionState || 'all',
      minAmount: req.query.minAmount || '',
      maxAmount: req.query.maxAmount || '',
      fromDate: req.query.fromDate || '',
      toDate: req.query.toDate || '',
      sortBy: req.query.sortBy || 'created_at',
      sortDir: req.query.sortDir || 'desc',
      page: Number(req.query.page || 1),
      limit: Number(req.query.limit || 10),
    });
    return res.json({ success: true, ...result });
  })
);

router.get(
  '/:checkoutId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const checkout = await getAbandonedCheckoutDetails(req.user, req.params.checkoutId);
    if (!checkout) {
      return res.status(404).json({ success: false, message: 'Abandoned checkout not found.' });
    }
    return res.json({ success: true, checkout });
  })
);

router.post(
  '/:checkoutId/comments',
  requireAuth,
  asyncHandler(async (req, res) => {
    const event = await addAbandonedComment(
      req.user,
      decodeURIComponent(req.params.checkoutId),
      req.body?.message
    );
    return res.status(201).json({ success: true, event });
  })
);

router.post(
  '/:checkoutId/nudge',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await triggerAbandonedNudge(
      req.user,
      decodeURIComponent(req.params.checkoutId),
      {
        channel: req.body?.channel || 'WhatsApp',
        includeCashfreeLink: req.body?.includeCashfreeLink !== false,
      }
    );
    return res.json({ success: true, ...result });
  })
);

export default router;
