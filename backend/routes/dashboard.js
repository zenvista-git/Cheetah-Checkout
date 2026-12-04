import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { getDashboardOverviewFromLive } from '../services/dashboardService.js';

const router = express.Router();

// GET /api/dashboard/overview?range=7d|30d — Zero dummy data: live Shopify + Supabase only
router.get(
  '/overview',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rangeKey = req.query.range === '30d' ? '30d' : '7d';
    const live = await getDashboardOverviewFromLive(req.user, rangeKey);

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
