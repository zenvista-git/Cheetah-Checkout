import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { getDashboardOverviewFromLive } from '../services/dashboardService.js';

const router = express.Router();

// GET /api/dashboard/overview?range=today|7d|30d|6m|1y|custom&fromDate=&toDate=
router.get(
  '/overview',
  requireAuth,
  asyncHandler(async (req, res) => {
    const allowed = new Set([
      'today',
      'yesterday',
      'this_week',
      'last_week',
      '7d',
      '1w',
      'this_month',
      'last_month',
      '30d',
      '1m',
      '6m',
      'this_year',
      'last_year',
      '1y',
      'custom',
    ]);
    const rawRange = String(req.query.range || '7d').toLowerCase();
    const rangeKey = allowed.has(rawRange) ? rawRange : '7d';
    const fromDate = req.query.fromDate ? String(req.query.fromDate).trim() : '';
    const toDate = req.query.toDate ? String(req.query.toDate).trim() : '';

    const live = await getDashboardOverviewFromLive(req.user, {
      rangeKey,
      fromDate,
      toDate,
    });

    if (live.missingSchema || !live.cockpit) {
      return res.status(500).json({
        success: false,
        code: 'SUPABASE_SCHEMA_MISSING',
        needsSqlMigration: true,
        message: 'Database schema is missing. Run backend/supabase_shopify_saas.sql in Supabase.',
      });
    }

    return res.json({
      success: true,
      user: req.user,
      range: rangeKey,
      needsSqlMigration: false,
      cockpit: live.cockpit,
    });
  })
);

export default router;
