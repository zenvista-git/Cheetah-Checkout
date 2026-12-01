import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { upsertUser, sanitizeUser } from '../services/userStore.js';
import { supabase, isSupabaseConfigured } from '../config/supabase.js';
import {
  createLiveCheckoutOrder,
  getDashboardOverviewFrom4NF,
} from '../services/dashboardService.js';

const router = express.Router();

const FALLBACK_PRESETS = {
  '7d': {
    label: '24 Nov 26 - 01 Dec 26',
    prevLabel: '16 Nov - 23 Nov',
    currLegend: 'Nov 24 - Dec 1',
    netSales: { value: '₹72,864', delta: '12.08%', positive: true, previous: '₹65,012', maxY: 25000, current: [9500, 19800, 6200, 6800, 20600, 900, 10100, 1400], prev: [12100, 12800, 4200, 4800, 17900, 8100, 5900, 2200], xLabels: ['Nov 24', 'Nov 26', 'Nov 28', 'Nov 30'], dates: ['Nov 24', 'Nov 25', 'Nov 26', 'Nov 27', 'Nov 28', 'Nov 29', 'Nov 30', 'Dec 01'] },
    aov: { value: '₹2,513', delta: '4.35%', positive: true, current: [2100, 2750, 2300, 2400, 2650, 2200, 2513], prev: [2200, 2400, 2500, 2100, 2350, 2300, 2408] },
    rpv: { value: '₹254', delta: '-4.32%', positive: false, current: [290, 245, 210, 235, 225, 275, 254], prev: [265, 270, 255, 245, 260, 262, 266] },
    totalOrders: { value: '29', delta: '7.41%', positive: true, series: [12, 9, 4, 6, 4, 9, 3, 12, 2] },
    avgSession: '3 min 47 s',
    funnel: [
      { stage: 'Checkout', count: 248, pct: '100%' },
      { stage: 'Login', count: 142, pct: '57%' },
      { stage: 'Address', count: 134, pct: '54%' },
      { stage: 'Payment', count: 114, pct: '46%' },
      { stage: 'Processing', count: 43, pct: '17%' },
      { stage: 'Orders', count: 29, pct: '12%' },
    ],
    discount: {
      lift: '90.21%',
      withCoupons: { conversions: '100.00%', orders: 1, sessions: 1 },
      withoutCoupons: { conversions: '9.79%', orders: 28, sessions: 286 },
    },
    channels: [
      { name: 'Facebook', color: '#1877F2', sessions: 10, orders: 1, sales: '₹1,102', conv: '10.00%' },
      { name: 'Google', color: '#EA4335', sessions: 170, orders: 17, sales: '₹38,746', conv: '10.00%' },
      { name: 'Instagram', color: '#E1306C', sessions: 44, orders: 6, sales: '₹18,920', conv: '13.64%' },
      { name: 'Direct Store', color: '#2B1600', sessions: 62, orders: 5, sales: '₹14,096', conv: '8.06%' },
    ],
    paymentMethods: [
      { label: 'UPI', pct: 79.0, color: '#10B981' },
      { label: 'Card', pct: 17.2, color: '#2563EB' },
      { label: 'Net Banking', pct: 3.8, color: '#F59E0B' },
    ],
  },
  '30d': {
    label: '01 Nov 26 - 01 Dec 26',
    prevLabel: '01 Oct - 31 Oct',
    currLegend: 'Nov 01 - Dec 1',
    netSales: { value: '₹3,18,420', delta: '24.60%', positive: true, previous: '₹2,55,540', maxY: 25000, current: [11500, 15800, 18200, 13400, 22400, 17200, 21100, 19400], prev: [9100, 11800, 12200, 14800, 16900, 13100, 15900, 14200], xLabels: ['Nov 01', 'Nov 10', 'Nov 20', 'Nov 30'], dates: ['Nov 01', 'Nov 05', 'Nov 10', 'Nov 14', 'Nov 18', 'Nov 22', 'Nov 26', 'Nov 30'] },
    aov: { value: '₹2,690', delta: '8.12%', positive: true, current: [2300, 2500, 2600, 2490, 2720, 2640, 2690], prev: [2150, 2280, 2400, 2350, 2420, 2460, 2488] },
    rpv: { value: '₹289', delta: '6.25%', positive: true, current: [250, 265, 270, 275, 282, 290, 289], prev: [240, 250, 248, 258, 262, 268, 272] },
    totalOrders: { value: '118', delta: '18.00%', positive: true, series: [8, 12, 10, 15, 13, 18, 16, 21, 19] },
    avgSession: '3 min 12 s',
    funnel: [
      { stage: 'Checkout', count: 980, pct: '100%' },
      { stage: 'Login', count: 642, pct: '65%' },
      { stage: 'Address', count: 590, pct: '60%' },
      { stage: 'Payment', count: 488, pct: '50%' },
      { stage: 'Processing', count: 162, pct: '17%' },
      { stage: 'Orders', count: 118, pct: '12%' },
    ],
    discount: {
      lift: '84.50%',
      withCoupons: { conversions: '42.10%', orders: 32, sessions: 76 },
      withoutCoupons: { conversions: '9.51%', orders: 86, sessions: 904 },
    },
    channels: [
      { name: 'Facebook', color: '#1877F2', sessions: 145, orders: 16, sales: '₹42,100', conv: '11.03%' },
      { name: 'Google', color: '#EA4335', sessions: 512, orders: 64, sales: '₹1,74,820', conv: '12.50%' },
      { name: 'Instagram', color: '#E1306C', sessions: 198, orders: 22, sales: '₹59,400', conv: '11.11%' },
      { name: 'Direct Store', color: '#2B1600', sessions: 125, orders: 16, sales: '₹42,100', conv: '12.80%' },
    ],
    paymentMethods: [
      { label: 'UPI', pct: 74.5, color: '#10B981' },
      { label: 'Card', pct: 19.8, color: '#2563EB' },
      { label: 'Net Banking', pct: 5.7, color: '#F59E0B' },
    ],
  },
};

router.get('/overview', requireAuth, async (req, res) => {
  const rangeKey = req.query.range === '30d' ? '30d' : '7d';

  try {
    const live = await getDashboardOverviewFrom4NF(req.user, rangeKey);
    if (!live.missingSchema && live.cockpit) {
      return res.json({
        success: true,
        user: req.user,
        range: rangeKey,
        needsSqlMigration: false,
        cockpit: live.cockpit,
      });
    }
  } catch (err) {
    console.warn('[dashboard/overview] 4NF query fallback:', err.message);
  }

  // Fallback until backend/supabase_4nf_dashboard.sql has been executed in Supabase
  const preset = FALLBACK_PRESETS[rangeKey];
  const storeName = req.user.store_domain || `${req.user.name || 'Merchant'} Store`;

  return res.json({
    success: true,
    user: req.user,
    range: rangeKey,
    needsSqlMigration: true,
    cockpit: {
      dataSource: 'fallback_pending_sql',
      storeName,
      storeDomain: req.user.store_domain || 'your-store.myshopify.com',
      plan: req.user.plan || 'STARTER',
      availableCredits: '₹3,191.38',
      avgCheckoutLatency: '0.18s',
      analytics: preset,
      recentOrders: [
        { id: '#CC-9482', customer: 'Ananya Sharma', phone: '+91 98110 •••42', method: 'UPI Intent (PhonePe)', amount: '₹2,499', status: 'Settled', latency: '0.16s', date: '01 Dec, 10:42 AM' },
        { id: '#CC-9481', customer: 'Rohan Malhotra', phone: '+91 98201 •••18', method: 'Saved Card + 1-Tap', amount: '₹4,150', status: 'Settled', latency: '0.19s', date: '01 Dec, 09:15 AM' },
      ],
      abandonedCheckouts: [
        { id: '#AB-402', customer: 'Neha Verma', cart: '₹2,180', stage: 'Payment Step', risk: 'Low', recoveryStatus: 'WhatsApp Nudge Sent' },
      ],
      coupons: [
        { code: 'CHEETAH10', type: 'Prepaid 10% Off', redemptions: 42, uplift: '+28% Prepaid Share', active: true },
      ],
      gateways: [
        { name: 'Razorpay Smart UPI', uptime: '99.98%', share: '54%', active: true },
        { name: 'Cashfree Auto-Route', uptime: '99.94%', share: '28%', active: true },
        { name: 'PhonePe Switch PG', uptime: '99.91%', share: '18%', active: true },
      ],
    },
  });
});

// Insert a real normalized 4NF checkout + order + transaction
router.post('/orders', requireAuth, async (req, res) => {
  try {
    const order = await createLiveCheckoutOrder(req.user, req.body || {});
    return res.status(201).json({ success: true, order });
  } catch (err) {
    console.error('[dashboard/orders] Error:', err.message);
    return res.status(400).json({ success: false, message: err.message });
  }
});

// Sync admin profile + store record in both cheetah_users and 4NF stores table
router.patch('/store', requireAuth, async (req, res) => {
  try {
    const cleanDomain = String(req.body?.storeDomain || '').trim().toLowerCase();
    const cleanPhone = String(req.body?.phone || '').trim();
    const cleanName = String(req.body?.name || '').trim();
    const updates = { email: req.user.email };
    if (cleanDomain) updates.store_domain = cleanDomain;
    if (cleanPhone) updates.phone = cleanPhone;
    if (cleanName) updates.name = cleanName;

    const updated = await upsertUser(updates);

    if (isSupabaseConfigured && supabase && (cleanDomain || cleanName)) {
      await supabase
        .from('stores')
        .update({
          ...(cleanDomain ? { store_domain: cleanDomain, store_name: cleanDomain } : {}),
          ...(cleanName && !cleanDomain ? { store_name: cleanName } : {}),
          updated_at: new Date().toISOString(),
        })
        .eq('owner_user_id', req.user.id);
    }

    return res.json({ success: true, user: sanitizeUser(updated) });
  } catch (err) {
    console.error('[dashboard/store] Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to update store configuration.' });
  }
});

export default router;
