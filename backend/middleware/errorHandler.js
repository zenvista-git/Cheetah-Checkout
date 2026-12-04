import { isSupabaseConfigured, supabase } from '../config/supabase.js';

export class AppError extends Error {
  constructor(message, { statusCode = 500, code = 'INTERNAL_ERROR', hint = '', details = null } = {}) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.hint = hint;
    this.details = details;
  }
}

export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export function classifyError(err) {
  if (!err) {
    return {
      statusCode: 500,
      code: 'UNKNOWN_ERROR',
      message: 'An unexpected server error occurred.',
      hint: '',
    };
  }

  if (err instanceof AppError) {
    return {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      hint: err.hint || '',
    };
  }

  const rawMsg = String(err.message || err.details || err || 'Unknown error');
  const msgLower = rawMsg.toLowerCase();
  const pgCode = String(err.code || '');

  // Body parser malformed JSON
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return {
      statusCode: 400,
      code: 'INVALID_JSON',
      message: 'Malformed JSON request body.',
      hint: 'Verify Content-Type: application/json and valid JSON syntax.',
    };
  }

  // CORS blocked
  if (msgLower.includes('not allowed by cors')) {
    return {
      statusCode: 403,
      code: 'CORS_BLOCKED',
      message: 'Origin not allowed by CORS policy.',
      hint: 'Add your frontend origin to CLIENT_URL in backend/.env.',
    };
  }

  // Supabase / PostgreSQL permission & schema errors
  if (pgCode === '42501' || msgLower.includes('permission denied')) {
    return {
      statusCode: 500,
      code: 'SUPABASE_PERMISSION_DENIED',
      message: `Database permission denied: ${rawMsg}`,
      hint: 'Run GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role in Supabase SQL Editor.',
    };
  }

  if (
    pgCode === '42P01' ||
    msgLower.includes('does not exist') ||
    msgLower.includes('schema cache')
  ) {
    return {
      statusCode: 500,
      code: 'SUPABASE_SCHEMA_MISSING',
      message: `Database table/column missing: ${rawMsg}`,
      hint: 'Run backend/supabase_shopify_saas.sql in Supabase SQL Editor.',
    };
  }

  if (pgCode === '23505' || msgLower.includes('duplicate key')) {
    return {
      statusCode: 409,
      code: 'DB_DUPLICATE_RECORD',
      message: 'A record with this unique value already exists.',
      hint: '',
    };
  }

  if (
    msgLower.includes('invalid api key') ||
    msgLower.includes('jwt') && msgLower.includes('supabase')
  ) {
    return {
      statusCode: 500,
      code: 'SUPABASE_AUTH_CONFIG_ERROR',
      message: 'Supabase API key or project URL is invalid.',
      hint: 'Check SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env.',
    };
  }

  // Shopify / upstream connectivity & rate-limit errors
  if (msgLower.includes('shopify')) {
    const status = err.statusCode || (msgLower.includes('429') ? 429 : msgLower.includes('401') ? 401 : 502);
    return {
      statusCode: status,
      code: err.code || 'SHOPIFY_API_ERROR',
      message: rawMsg,
      hint: err.hint || 'Check your Shopify store connection and API credentials.',
    };
  }

  if (
    msgLower.includes('fetch failed') ||
    msgLower.includes('econnrefused') ||
    msgLower.includes('enotfound') ||
    msgLower.includes('etimedout') ||
    err.code === 'ECONNREFUSED' ||
    err.code === 'ENOTFOUND' ||
    err.code === 'ETIMEDOUT'
  ) {
    return {
      statusCode: 503,
      code: 'UPSTREAM_NETWORK_ERROR',
      message: 'Unable to reach external service (Supabase/Shopify/SMTP). Check internet/SSL connectivity.',
      hint: rawMsg,
    };
  }

  return {
    statusCode: Number(err.statusCode || err.status || 500),
    code: String(err.code || 'INTERNAL_SERVER_ERROR'),
    message: rawMsg || 'Internal server error.',
    hint: '',
  };
}

export function notFoundHandler(req, res) {
  return res.status(404).json({
    success: false,
    code: 'ROUTE_NOT_FOUND',
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
}

export function globalErrorHandler(err, req, res, _next) {
  const normalized = classifyError(err);
  const isProd = process.env.NODE_ENV === 'production';

  console.error(
    `[ERROR] [${req.method} ${req.originalUrl}] status=${normalized.statusCode} code=${normalized.code} msg="${normalized.message}"`
  );
  if (!isProd && err?.stack && normalized.statusCode >= 500) {
    console.error(err.stack);
  }

  if (res.headersSent) {
    return;
  }

  return res.status(normalized.statusCode).json({
    success: false,
    code: normalized.code,
    message: normalized.message,
    ...(!isProd && normalized.hint ? { hint: normalized.hint } : {}),
  });
}

export async function getSystemHealthDiagnostics() {
  const shopifyClientId = (process.env.SHOPIFY_CLIENT_ID || process.env.SHOPIFY_API_KEY || '').trim();
  const shopifyClientSecret = (process.env.SHOPIFY_CLIENT_SECRET || process.env.SHOPIFY_API_SECRET || '').trim();
  const encKey = (process.env.TOKEN_ENCRYPTION_KEY || '').trim();
  const redirectUri = (process.env.SHOPIFY_REDIRECT_URI || '').trim();

  const shopifyConfigured = Boolean(shopifyClientId && shopifyClientSecret && redirectUri);
  const encryptionReady = encKey.length >= 32;

  let supabaseStatus = { configured: isSupabaseConfigured, ok: false, error: null };
  if (isSupabaseConfigured && supabase) {
    try {
      const [usersCheck, storesCheck, configsCheck] = await Promise.all([
        supabase.from('cheetah_users').select('id').limit(1),
        supabase.from('stores').select('id').limit(1),
        supabase.from('store_module_configs').select('module_key').limit(1),
      ]);
      const firstErr = usersCheck.error || storesCheck.error || configsCheck.error;
      if (firstErr) {
        const mapped = classifyError(firstErr);
        supabaseStatus = {
          configured: true,
          ok: false,
          code: mapped.code,
          error: mapped.message,
          hint: mapped.hint,
        };
      } else {
        supabaseStatus = { configured: true, ok: true, error: null };
      }
    } catch (err) {
      const mapped = classifyError(err);
      supabaseStatus = {
        configured: true,
        ok: false,
        code: mapped.code,
        error: mapped.message,
        hint: mapped.hint,
      };
    }
  }

  return {
    ok: supabaseStatus.ok && shopifyConfigured && encryptionReady,
    timestamp: new Date().toISOString(),
    supabase: supabaseStatus,
    shopify: {
      configured: shopifyConfigured,
      apiVersion: (process.env.SHOPIFY_API_VERSION || '2025-01').trim(),
      redirectUriConfigured: Boolean(redirectUri),
      encryptionReady,
      missingVars: [
        ...(!shopifyClientId ? ['SHOPIFY_CLIENT_ID'] : []),
        ...(!shopifyClientSecret ? ['SHOPIFY_CLIENT_SECRET'] : []),
        ...(!redirectUri ? ['SHOPIFY_REDIRECT_URI'] : []),
        ...(!encryptionReady ? ['TOKEN_ENCRYPTION_KEY'] : []),
      ],
    },
  };
}

export async function verifyStartupConnections() {
  const health = await getSystemHealthDiagnostics();
  if (health.supabase.ok) {
    console.log('[Startup] Supabase DB connection: OK (cheetah_users, stores, store_module_configs)');
  } else {
    console.error(
      `[Startup] Supabase DB connection FAILED (${health.supabase.code || 'ERROR'}): ${health.supabase.error || 'Not configured'}`
    );
    if (health.supabase.hint) {
      console.error(`[Startup] Hint: ${health.supabase.hint}`);
    }
  }

  if (health.shopify.configured && health.shopify.encryptionReady) {
    console.log(`[Startup] Shopify OAuth & Token Crypto: READY (API ${health.shopify.apiVersion})`);
  } else {
    console.warn(
      `[Startup] Shopify OAuth config incomplete. Missing: ${health.shopify.missingVars.join(', ')}`
    );
  }
  return health;
}

export function registerProcessErrorHandlers(server) {
  process.on('unhandledRejection', (reason) => {
    const mapped = classifyError(reason instanceof Error ? reason : new Error(String(reason)));
    console.error(`[Process] Unhandled Rejection [${mapped.code}]: ${mapped.message}`);
  });

  process.on('uncaughtException', (err) => {
    const mapped = classifyError(err);
    console.error(`[Process] Uncaught Exception [${mapped.code}]: ${mapped.message}`);
    if (err?.stack) console.error(err.stack);
  });

  const gracefulShutdown = (signal) => {
    console.log(`[Process] Received ${signal}. Closing HTTP server gracefully...`);
    server.close(() => {
      console.log('[Process] HTTP server closed cleanly.');
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  };

  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
}
