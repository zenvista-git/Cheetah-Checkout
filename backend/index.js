import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/dashboard.js';
import ordersRoutes from './routes/orders.js';
import abandonedRoutes from './routes/abandoned.js';
import storesRoutes from './routes/stores.js';
import couponsRoutes from './routes/coupons.js';
import shippingRoutes from './routes/shipping.js';
import offersRoutes from './routes/offers.js';
import upsellRoutes from './routes/upsell.js';
import customizationRoutes from './routes/customization.js';
import rtoRoutes from './routes/rto.js';
import checkoutRoutes, { cashfreeWebhookRouter } from './routes/checkout.js';
import shopifyRoutes, { shopifyWebhookRouter } from './routes/shopify.js';
import {
  asyncHandler,
  getSystemHealthDiagnostics,
  globalErrorHandler,
  notFoundHandler,
  registerProcessErrorHandlers,
  verifyStartupConnections,
} from './middleware/errorHandler.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173,http://localhost:5174')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  helmet({
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors((req, callback) => {
    const origin = req.header('Origin');
    if (req.path.startsWith('/api/checkout')) {
      return callback(null, { origin: true, credentials: true });
    }
    if (!origin || allowedOrigins.includes(origin) || origin.startsWith('http://localhost:')) {
      return callback(null, { origin: true, credentials: true });
    }
    return callback(new Error('Not allowed by CORS'));
  })
);
app.use(morgan('dev'));

// IMPORTANT: Mount Webhooks with raw body BEFORE express.json() so HMAC verification stays exact
app.use(
  '/api/shopify/webhooks',
  express.raw({ type: 'application/json', limit: '2mb' }),
  shopifyWebhookRouter
);

app.use(
  '/api/checkout/webhooks/cashfree',
  express.raw({ type: 'application/json', limit: '2mb' }),
  cashfreeWebhookRouter
);

app.use(express.json({ limit: '5mb' }));

app.get('/', (req, res) => {
  res.json({ message: 'CheetahCheckout Backend API is running' });
});

// Live connectivity & configuration diagnostics (Supabase + Shopify OAuth + Crypto)
app.get(
  '/api/health',
  asyncHandler(async (req, res) => {
    const diagnostics = await getSystemHealthDiagnostics();
    return res.status(diagnostics.ok ? 200 : 503).json({
      success: diagnostics.ok,
      ...diagnostics,
    });
  })
);

app.use('/api/auth', authRoutes);
app.use('/api/shopify', shopifyRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/abandoned', abandonedRoutes);
app.use('/api/stores', storesRoutes);
app.use('/api/coupons', couponsRoutes);
app.use('/api/shipping', shippingRoutes);
app.use('/api/offers', offersRoutes);
app.use('/api/upsell', upsellRoutes);
app.use('/api/customization', customizationRoutes);
app.use('/api/rto', rtoRoutes);
app.use('/api/checkout', checkoutRoutes);

// Centralized 404 & Error Control System (catches Supabase, Shopify, CORS, JSON & async route errors)
app.use(notFoundHandler);
app.use(globalErrorHandler);

const server = app.listen(PORT, async () => {
  console.log(`CheetahCheckout Backend running on http://localhost:${PORT}`);
  await verifyStartupConnections();
});

registerProcessErrorHandlers(server);
