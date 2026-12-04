import crypto from 'crypto';
import { AppError } from '../middleware/errorHandler.js';

export const DEFAULT_SHOPIFY_SCOPES = [
  'read_orders',
  'write_orders',
  'read_order_edits',
  'write_order_edits',
  'read_draft_orders',
  'write_draft_orders',
  'read_checkouts',
  'read_customers',
  'write_customers',
  'read_products',
  'read_inventory',
  'read_publications',
  'read_shipping',
  'write_shipping',
  'read_locations',
  'read_markets',
  'read_fulfillments',
  'write_fulfillments',
  'read_merchant_managed_fulfillment_orders',
  'write_merchant_managed_fulfillment_orders',
  'read_discounts',
  'write_discounts',
  'read_price_rules',
  'write_price_rules',
  'read_themes',
  'read_script_tags',
  'write_script_tags',
  'read_pixels',
  'write_pixels',
  'read_analytics',
  'unauthenticated_read_product_listings',
  'unauthenticated_read_checkouts',
  'unauthenticated_write_checkouts',
];

export function getShopifyEnvConfig() {
  const clientId = (process.env.SHOPIFY_CLIENT_ID || process.env.SHOPIFY_API_KEY || '').trim();
  const clientSecret = (process.env.SHOPIFY_CLIENT_SECRET || process.env.SHOPIFY_API_SECRET || '').trim();
  const apiVersion = (process.env.SHOPIFY_API_VERSION || '2025-01').trim();
  const rawScopes = (process.env.SHOPIFY_SCOPES || DEFAULT_SHOPIFY_SCOPES.join(',')).trim();
  const scopes = rawScopes
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')[0]
    .trim()
    .replace(/\/+$/, '');

  const port = process.env.PORT || 5000;
  const appUrl = (process.env.APP_URL || `http://localhost:${port}`).trim().replace(/\/+$/, '');
  const redirectUri = (process.env.SHOPIFY_REDIRECT_URI || `${appUrl}/api/shopify/callback`).trim();

  return {
    clientId,
    clientSecret,
    apiVersion,
    scopes,
    scopeString: scopes.join(','),
    clientUrl,
    appUrl,
    redirectUri,
    isConfigured: Boolean(clientId && clientSecret),
  };
}

export function normalizeShopDomain(input = '') {
  let cleaned = String(input || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '');

  if (!cleaned) return '';
  if (!cleaned.includes('.')) {
    cleaned = `${cleaned}.myshopify.com`;
  }

  // Strict myshopify.com validation prevents SSRF / open host injection
  if (!/^[a-z0-9][a-z0-9-]{1,100}\.myshopify\.com$/.test(cleaned)) {
    throw new AppError(
      'Invalid Shopify store domain. Use your *.myshopify.com domain (e.g. my-brand.myshopify.com).',
      { statusCode: 400, code: 'SHOPIFY_INVALID_SHOP_DOMAIN' }
    );
  }
  return cleaned;
}

function getAesKey() {
  const rawKey = (process.env.TOKEN_ENCRYPTION_KEY || '').trim();
  if (!rawKey) {
    throw new AppError('TOKEN_ENCRYPTION_KEY is missing in backend/.env.', {
      statusCode: 500,
      code: 'SHOPIFY_CRYPTO_NOT_CONFIGURED',
      hint: 'Generate a 64-char hex key and set TOKEN_ENCRYPTION_KEY in backend/.env.',
    });
  }
  if (/^[0-9a-fA-F]{64}$/.test(rawKey)) {
    return Buffer.from(rawKey, 'hex');
  }
  return crypto.createHash('sha256').update(rawKey).digest();
}

export function encryptToken(plainToken = '') {
  const value = String(plainToken || '').trim();
  if (!value) return '';
  const key = getAesKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptToken(payload = '') {
  const value = String(payload || '').trim();
  if (!value) return '';
  if (!value.startsWith('v1:')) {
    return value;
  }
  const parts = value.split(':');
  if (parts.length !== 4) {
    throw new AppError('Stored Shopify token format is corrupted.', {
      statusCode: 500,
      code: 'SHOPIFY_TOKEN_CORRUPT',
    });
  }
  const [, ivHex, tagHex, encHex] = parts;
  const key = getAesKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(encHex, 'hex')),
    decipher.final(),
  ]);
  return plain.toString('utf8');
}

export function maskSecretToken(rawToken = '', prefixFallback = 'shpat_') {
  const raw = String(rawToken || '').trim();
  if (!raw) return '';
  const prefix = raw.startsWith('shpat_')
    ? 'shpat_'
    : raw.startsWith('shpca_')
    ? 'shpca_'
    : raw.startsWith('shpsf_')
    ? 'shpsf_'
    : prefixFallback;
  const tail = raw.slice(-4);
  return `${prefix}${'•'.repeat(20)}${tail}`;
}

export function encryptTokenBundle({
  accessToken,
  refreshToken = '',
  expiresIn = 0,
  refreshTokenExpiresIn = 0,
}) {
  const now = Date.now();
  const expiresAt = expiresIn ? now + Number(expiresIn) * 1000 : null;
  const refreshExpiresAt = refreshTokenExpiresIn
    ? now + Number(refreshTokenExpiresIn) * 1000
    : null;

  return encryptToken(
    JSON.stringify({
      v: 2,
      accessToken: String(accessToken || '').trim(),
      refreshToken: String(refreshToken || '').trim(),
      expiresAt,
      refreshExpiresAt,
    })
  );
}

export function decryptTokenBundle(encryptedPayload = '') {
  const plain = decryptToken(encryptedPayload);
  if (!plain) {
    return { accessToken: '', refreshToken: '', expiresAt: null, refreshExpiresAt: null };
  }
  if (plain.startsWith('{')) {
    try {
      const parsed = JSON.parse(plain);
      if (parsed && typeof parsed === 'object' && parsed.accessToken) {
        return {
          accessToken: String(parsed.accessToken || ''),
          refreshToken: String(parsed.refreshToken || ''),
          expiresAt: parsed.expiresAt ? Number(parsed.expiresAt) : null,
          refreshExpiresAt: parsed.refreshExpiresAt ? Number(parsed.refreshExpiresAt) : null,
        };
      }
    } catch {
      // fall through as plain token
    }
  }
  return { accessToken: plain, refreshToken: '', expiresAt: null, refreshExpiresAt: null };
}

export function isTokenExpiringSoon(bundle, bufferMs = 5 * 60 * 1000) {
  if (!bundle?.expiresAt) return false;
  return Date.now() + bufferMs >= Number(bundle.expiresAt);
}

function getStateSigningSecret() {
  const cfg = getShopifyEnvConfig();
  return cfg.clientSecret || process.env.JWT_SECRET || 'cheetah_oauth_state_secret';
}

export function signOAuthState({ userId, shop, customDomain = '' }) {
  const payload = {
    userId,
    shop,
    customDomain: String(customDomain || '').trim().toLowerCase(),
    ts: Date.now(),
    nonce: crypto.randomBytes(10).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getStateSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyOAuthState(stateParam = '', maxAgeMs = 15 * 60 * 1000) {
  const raw = String(stateParam || '').trim();
  const [encoded, sig] = raw.split('.');
  if (!encoded || !sig) {
    throw new AppError('Invalid OAuth state format.', {
      statusCode: 400,
      code: 'SHOPIFY_INVALID_STATE',
    });
  }

  const expectedSig = crypto
    .createHmac('sha256', getStateSigningSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    throw new AppError('OAuth state signature verification failed.', {
      statusCode: 403,
      code: 'SHOPIFY_STATE_TAMPERED',
    });
  }

  let parsed;
  try {
    parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  } catch {
    throw new AppError('Malformed OAuth state payload.', {
      statusCode: 400,
      code: 'SHOPIFY_INVALID_STATE',
    });
  }

  if (!parsed?.userId || !parsed?.shop) {
    throw new AppError('Incomplete OAuth state payload.', {
      statusCode: 400,
      code: 'SHOPIFY_INVALID_STATE',
    });
  }

  if (Date.now() - Number(parsed.ts || 0) > maxAgeMs) {
    throw new AppError('OAuth session expired. Please reconnect your Shopify store.', {
      statusCode: 400,
      code: 'SHOPIFY_STATE_EXPIRED',
    });
  }

  return parsed;
}

export function verifyShopifyOAuthHmac(query = {}) {
  const { clientSecret } = getShopifyEnvConfig();
  const providedHmac = String(query.hmac || '').trim();
  if (!clientSecret || !providedHmac) return false;

  const message = Object.keys(query)
    .filter((key) => key !== 'hmac' && key !== 'signature')
    .sort()
    .map((key) => {
      const val = Array.isArray(query[key]) ? query[key].join(',') : String(query[key] ?? '');
      return `${key}=${val}`;
    })
    .join('&');

  const generated = crypto
    .createHmac('sha256', clientSecret)
    .update(message)
    .digest('hex');

  const a = Buffer.from(providedHmac, 'utf8');
  const b = Buffer.from(generated, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function verifyShopifyWebhookHmac(rawBodyBuffer, hmacHeader = '') {
  const { clientSecret } = getShopifyEnvConfig();
  if (!clientSecret || !rawBodyBuffer || !hmacHeader) return false;

  const digest = crypto
    .createHmac('sha256', clientSecret)
    .update(rawBodyBuffer)
    .digest('base64');

  const a = Buffer.from(String(hmacHeader).trim(), 'utf8');
  const b = Buffer.from(digest, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
