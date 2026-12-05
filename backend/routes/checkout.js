import express from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import {
  calculateCheckoutQuote,
  getCheckoutRecoverySnapshot,
  initiateCheckoutPayment,
  listPublicStoreProducts,
  processCashfreeWebhook,
  recordCheckoutAbandonment,
  sendCheckoutOtp,
  upsertCheckoutSession,
  verifyCashfreePaymentLinkAndConvert,
  verifyCheckoutOtp,
  verifyCheckoutPaymentAndCreateOrder,
} from '../services/checkoutService.js';
import { getShopifyEnvConfig } from '../services/shopifyCrypto.js';
import { buildStorefrontLauncherScript } from '../services/storefrontLauncherTemplate.js';

const router = express.Router();
export const cashfreeWebhookRouter = express.Router();

cashfreeWebhookRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body.toString('utf8')
      : typeof req.body === 'string'
      ? req.body
      : JSON.stringify(req.body || {});
    const timestamp = req.get('x-webhook-timestamp') || '';
    const signature = req.get('x-webhook-signature') || '';

    const result = await processCashfreeWebhook({ rawBody, timestamp, signature });
    return res.json({ success: true, ...result });
  })
);

// Storefront CORS middleware — allows requests from dashboard localhost & any live *.myshopify.com / merchant domain
router.use((req, res, next) => {
  const reqOrigin = req.get('Origin');
  if (reqOrigin) {
    res.setHeader('Access-Control-Allow-Origin', reqOrigin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  } else {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Shop-Domain');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  return next();
});

// GET /api/checkout/launcher.js — Public Storefront ScriptTag & Theme App Embed runtime script
router.get('/launcher.js', (req, res) => {
  const cfg = getShopifyEnvConfig();
  const inferredHost = req.get('host') ? `${req.protocol}://${req.get('host')}` : cfg.appUrl;
  const apiBase = cfg.appUrl.startsWith('https://') ? cfg.appUrl : inferredHost;
  const js = buildStorefrontLauncherScript({ apiBaseUrl: apiBase });

  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=60');
  return res.send(js);
});

// GET /api/checkout/catalog?shop=... — Public active storefront product list for 1-Click Checkout launcher/preview
router.get(
  '/catalog',
  asyncHandler(async (req, res) => {
    const shop = req.query.shop || req.query.storeId || '';
    const result = await listPublicStoreProducts(shop, req.query.q || '');
    return res.json({ success: true, ...result });
  })
);

// POST /api/checkout/session — Creates checkout_sessions row & logs funnel step (started -> login -> address -> payment)
router.post(
  '/session',
  asyncHandler(async (req, res) => {
    const result = await upsertCheckoutSession(req.body || {});
    return res.json({ success: true, ...result });
  })
);

// POST /api/checkout/otp/send — Sends 1-Click Login OTP challenge
router.post(
  '/otp/send',
  asyncHandler(async (req, res) => {
    const result = await sendCheckoutOtp(req.body || {});
    return res.json({ success: true, ...result });
  })
);

// POST /api/checkout/otp/verify — Verifies OTP challenge & autofills Shopify saved addresses
router.post(
  '/otp/verify',
  asyncHandler(async (req, res) => {
    const result = await verifyCheckoutOtp(req.body || {});
    return res.json({ success: true, ...result });
  })
);

// POST /api/checkout/quote — Applies live Shopify coupons, Payment Offers, RTO COD/PIN blocks, Partial COD split, Shipping rates & GST rules
router.post(
  '/quote',
  asyncHandler(async (req, res) => {
    const quote = await calculateCheckoutQuote(req.body || {});
    return res.json({ success: true, ...quote });
  })
);

// POST /api/checkout/payment/initiate — Creates Razorpay / Cashfree / PhonePe / COD PG order
router.post(
  '/payment/initiate',
  asyncHandler(async (req, res) => {
    const init = await initiateCheckoutPayment(req.body || {});
    return res.json({ success: true, ...init });
  })
);

// POST /api/checkout/payment/verify — Verifies Cashfree/Razorpay/PhonePe signature -> calls Shopify orderCreate -> converts checkout_sessions
router.post(
  '/payment/verify',
  asyncHandler(async (req, res) => {
    const result = await verifyCheckoutPaymentAndCreateOrder(req.body || {});
    return res.json({ success: true, ...result });
  })
);

// POST /api/checkout/abandon — Marks drawer checkout session ABANDONED with cart/address snapshot
router.post(
  '/abandon',
  asyncHandler(async (req, res) => {
    const result = await recordCheckoutAbandonment(req.body || {});
    return res.json({ success: true, ...result });
  })
);

// GET /api/checkout/recovery/:recoverId?shop=...&rt=... — Restores abandoned cart + address into 1-Click Drawer
router.get(
  '/recovery/:recoverId',
  asyncHandler(async (req, res) => {
    const result = await getCheckoutRecoverySnapshot({
      shop: req.query.shop || req.query.storeId || '',
      recoverId: req.params.recoverId,
      rt: req.query.rt || '',
    });
    return res.json({ success: true, ...result });
  })
);

// POST /api/checkout/payment-link/verify — Verifies paid Cashfree recovery payment link & creates Shopify order
router.post(
  '/payment-link/verify',
  asyncHandler(async (req, res) => {
    const result = await verifyCashfreePaymentLinkAndConvert(req.body || {});
    return res.json({ success: true, ...result });
  })
);

export default router;
