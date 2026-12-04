import { supabase } from '../config/supabase.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  decryptTokenBundle,
  encryptTokenBundle,
  getShopifyEnvConfig,
  isTokenExpiringSoon,
  normalizeShopDomain,
  signOAuthState,
} from './shopifyCrypto.js';

const refreshLocks = new Map();

export function buildShopifyAuthUrl({ userId, shop, customDomain = '' }) {
  const cfg = getShopifyEnvConfig();
  if (!cfg.isConfigured) {
    throw new AppError('Shopify Partner credentials missing in backend/.env.', {
      statusCode: 500,
      code: 'SHOPIFY_ENV_MISSING',
      hint: 'Set SHOPIFY_CLIENT_ID and SHOPIFY_CLIENT_SECRET in backend/.env.',
    });
  }

  const cleanShop = normalizeShopDomain(shop);
  const state = signOAuthState({ userId, shop: cleanShop, customDomain });

  const params = new URLSearchParams({
    client_id: cfg.clientId,
    scope: cfg.scopeString,
    redirect_uri: cfg.redirectUri,
    state,
  });

  return {
    shop: cleanShop,
    scopes: cfg.scopes,
    redirectUri: cfg.redirectUri,
    authUrl: `https://${cleanShop}/admin/oauth/authorize?${params.toString()}`,
  };
}

export async function exchangeCodeForAccessToken({ shop, code }) {
  const cfg = getShopifyEnvConfig();
  const cleanShop = normalizeShopDomain(shop);

  // Request expiring offline access token + refresh_token (mandatory for Dec 2026+ Shopify apps)
  const form = new URLSearchParams({
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
    code: String(code),
    expiring: '1',
  });

  const response = await fetch(`https://${cleanShop}/admin/oauth/access_token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: form.toString(),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data?.access_token) {
    throw new AppError(
      data?.error_description || data?.error || `Shopify token exchange failed (${response.status}).`,
      { statusCode: 502, code: 'SHOPIFY_TOKEN_EXCHANGE_FAILED' }
    );
  }

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || '',
    expiresIn: Number(data.expires_in || 0),
    refreshTokenExpiresIn: Number(data.refresh_token_expires_in || 0),
    scope: data.scope || cfg.scopeString,
  };
}

export async function refreshShopifyAccessToken({ shop, refreshToken }) {
  const cfg = getShopifyEnvConfig();
  const cleanShop = normalizeShopDomain(shop);

  const form = new URLSearchParams({
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
    grant_type: 'refresh_token',
    refresh_token: String(refreshToken),
  });

  const response = await fetch(`https://${cleanShop}/admin/oauth/access_token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: form.toString(),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data?.access_token) {
    throw new AppError(
      data?.error_description || data?.error || 'Shopify token refresh failed. Please reconnect your store.',
      { statusCode: 401, code: 'SHOPIFY_REFRESH_FAILED' }
    );
  }

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || refreshToken,
    expiresIn: Number(data.expires_in || 3600),
    refreshTokenExpiresIn: Number(data.refresh_token_expires_in || 0),
    scope: data.scope || cfg.scopeString,
  };
}

export async function shopifyRestRequest({ shop, accessToken, method = 'GET', path, body = null }) {
  const cfg = getShopifyEnvConfig();
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = `https://${shop}/admin/api/${cfg.apiVersion}${cleanPath}`;

  const response = await fetch(url, {
    method,
    headers: {
      'X-Shopify-Access-Token': accessToken,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const text = await response.text();
  let json = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }

  if (!response.ok) {
    const errMsg =
      typeof json?.errors === 'string'
        ? json.errors
        : json?.errors
        ? JSON.stringify(json.errors)
        : `Shopify REST API error (${response.status})`;
    throw new AppError(errMsg, {
      statusCode: response.status === 401 ? 401 : response.status === 429 ? 429 : 502,
      code: response.status === 401 ? 'SHOPIFY_TOKEN_REVOKED' : 'SHOPIFY_REST_ERROR',
    });
  }

  return json;
}

export async function shopifyGraphqlRequest({ shop, accessToken, query, variables = {} }) {
  const cfg = getShopifyEnvConfig();
  const url = `https://${shop}/admin/api/${cfg.apiVersion}/graphql.json`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'X-Shopify-Access-Token': accessToken,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ query, variables }),
  });

  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new AppError(`Shopify GraphQL HTTP ${response.status}`, {
      statusCode: response.status === 401 ? 401 : response.status === 429 ? 429 : 502,
      code: response.status === 401 ? 'SHOPIFY_TOKEN_REVOKED' : 'SHOPIFY_GRAPHQL_ERROR',
    });
  }

  if (Array.isArray(json.errors) && json.errors.length > 0) {
    throw new AppError(json.errors.map((e) => e.message).join('; '), {
      statusCode: 502,
      code: 'SHOPIFY_GRAPHQL_QUERY_ERROR',
    });
  }

  return json.data;
}

export async function fetchShopifyShopProfile({ shop, accessToken }) {
  const data = await shopifyRestRequest({
    shop,
    accessToken,
    method: 'GET',
    path: '/shop.json',
  });
  const s = data?.shop || {};
  return {
    storeName: s.name || shop,
    shopifyDomain: s.myshopify_domain || shop,
    customDomain: s.domain || s.myshopify_domain || shop,
    email: s.email || '',
    currency: s.currency || 'INR',
    originState: s.province || '',
    taxesIncluded: typeof s.taxes_included === 'boolean' ? s.taxes_included : true,
    taxOnShipping: typeof s.tax_shipping === 'boolean' ? s.tax_shipping : false,
    addressLine: [s.address1, s.city, s.province, s.zip, s.country_name].filter(Boolean).join(', '),
    countryCode: s.country_code || 'IN',
  };
}

export async function ensureStorefrontAccessToken({ shop, accessToken }) {
  try {
    const existing = await shopifyRestRequest({
      shop,
      accessToken,
      method: 'GET',
      path: '/storefront_access_tokens.json',
    });
    const list = existing?.storefront_access_tokens || [];
    const match = list.find((t) => t.title === 'CheetahCheckout Storefront') || list[0];
    if (match?.access_token) {
      return match.access_token;
    }

    const created = await shopifyRestRequest({
      shop,
      accessToken,
      method: 'POST',
      path: '/storefront_access_tokens.json',
      body: {
        storefront_access_token: {
          title: 'CheetahCheckout Storefront',
        },
      },
    });
    return created?.storefront_access_token?.access_token || '';
  } catch (err) {
    console.warn('[shopifyClient] Storefront token setup skipped:', err.message);
    return '';
  }
}

export async function registerDefaultWebhooks({ shop, accessToken }) {
  const cfg = getShopifyEnvConfig();
  // Shopify rejects localhost / non-HTTPS webhook addresses; skip silently in local HTTP dev
  if (!cfg.appUrl.startsWith('https://')) {
    return { registered: [], skippedReason: 'APP_URL is not HTTPS (use ngrok for live webhooks)' };
  }

  const topics = [
    { topic: 'orders/create', slug: 'orders-create' },
    { topic: 'orders/updated', slug: 'orders-updated' },
    { topic: 'products/update', slug: 'products-update' },
    { topic: 'app/uninstalled', slug: 'app-uninstalled' },
  ];

  let existingTopics = new Set();
  try {
    const existingRes = await shopifyRestRequest({
      shop,
      accessToken,
      method: 'GET',
      path: '/webhooks.json',
    });
    existingTopics = new Set((existingRes?.webhooks || []).map((w) => `${w.topic}|${w.address}`));
  } catch {
    // proceed to registration attempts
  }

  const registered = [];
  for (const item of topics) {
    const address = `${cfg.appUrl}/api/shopify/webhooks/${item.slug}`;
    if (existingTopics.has(`${item.topic}|${address}`)) {
      registered.push(item.topic);
      continue;
    }
    try {
      await shopifyRestRequest({
        shop,
        accessToken,
        method: 'POST',
        path: '/webhooks.json',
        body: {
          webhook: {
            topic: item.topic,
            address,
            format: 'json',
          },
        },
      });
      registered.push(item.topic);
    } catch (err) {
      console.warn(`[shopifyClient] Webhook ${item.topic} skipped:`, err.message);
    }
  }

  return { registered, skippedReason: null };
}

async function rotateAndPersistToken(store, currentBundle) {
  if (!currentBundle?.refreshToken) {
    throw new AppError('Shopify access token expired. Reconnect your store in Settings.', {
      statusCode: 401,
      code: 'SHOPIFY_TOKEN_EXPIRED',
    });
  }

  if (refreshLocks.has(store.id)) {
    return refreshLocks.get(store.id);
  }

  const promise = (async () => {
    const refreshed = await refreshShopifyAccessToken({
      shop: store.shopify_domain,
      refreshToken: currentBundle.refreshToken,
    });

    const nextEncrypted = encryptTokenBundle({
      accessToken: refreshed.accessToken,
      refreshToken: refreshed.refreshToken,
      expiresIn: refreshed.expiresIn,
      refreshTokenExpiresIn: refreshed.refreshTokenExpiresIn,
    });

    const { error } = await supabase
      .from('stores')
      .update({
        shopify_access_token_enc: nextEncrypted,
        shopify_scopes: refreshed.scope || store.shopify_scopes,
      })
      .eq('id', store.id);

    if (error) throw error;

    return {
      accessToken: refreshed.accessToken,
      refreshToken: refreshed.refreshToken,
      expiresAt: refreshed.expiresIn ? Date.now() + refreshed.expiresIn * 1000 : null,
      refreshExpiresAt: refreshed.refreshTokenExpiresIn
        ? Date.now() + refreshed.refreshTokenExpiresIn * 1000
        : null,
    };
  })().finally(() => {
    refreshLocks.delete(store.id);
  });

  refreshLocks.set(store.id, promise);
  return promise;
}

export async function getShopifyClientForUser(userId) {
  if (!supabase || !userId) {
    throw new AppError('Authentication or database unavailable.', {
      statusCode: 500,
      code: 'SHOPIFY_CONTEXT_UNAVAILABLE',
    });
  }

  const { data: store, error } = await supabase
    .from('stores')
    .select('*')
    .eq('owner_user_id', userId)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!store || !store.shopify_connected || !store.shopify_access_token_enc) {
    throw new AppError('Shopify store is not connected yet. Connect your store in Settings.', {
      statusCode: 400,
      code: 'SHOPIFY_NOT_CONNECTED',
    });
  }

  let bundle = decryptTokenBundle(store.shopify_access_token_enc);
  if (isTokenExpiringSoon(bundle) && bundle.refreshToken) {
    bundle = await rotateAndPersistToken(store, bundle);
  }

  const shop = store.shopify_domain;

  const withAutoRefresh = async (fn) => {
    try {
      return await fn(bundle.accessToken);
    } catch (err) {
      if (err.code === 'SHOPIFY_TOKEN_REVOKED' && bundle.refreshToken) {
        bundle = await rotateAndPersistToken(store, bundle);
        return await fn(bundle.accessToken);
      }
      throw err;
    }
  };

  return {
    store,
    shop,
    get accessToken() {
      return bundle.accessToken;
    },
    rest: (method, path, body) =>
      withAutoRefresh((tok) => shopifyRestRequest({ shop, accessToken: tok, method, path, body })),
    graphql: (query, variables) =>
      withAutoRefresh((tok) => shopifyGraphqlRequest({ shop, accessToken: tok, query, variables })),
  };
}
