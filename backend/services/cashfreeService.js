import crypto from 'crypto';
import { supabase } from '../config/supabase.js';
import { AppError } from '../middleware/errorHandler.js';
import { decryptToken } from './shopifyCrypto.js';

const CASHFREE_API_VERSION = (process.env.CASHFREE_API_VERSION || '2023-08-01').trim();

export function getCashfreeBaseUrl(environment = 'SANDBOX') {
  return String(environment || '').toUpperCase() === 'PRODUCTION'
    ? 'https://api.cashfree.com/pg'
    : 'https://sandbox.cashfree.com/pg';
}

export function isMissingPaymentTableError(err) {
  const code = String(err?.code || '');
  const msg = String(err?.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    code === 'PGRST204' ||
    code === '42703' ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  );
}

function decryptGatewaySecretSafely(gwRecord = {}) {
  const rawEnc = String(gwRecord?.keySecretEnc || '').trim();
  const rawPlain = String(gwRecord?.keySecret || '').trim();
  if (rawEnc) {
    try {
      return decryptToken(rawEnc);
    } catch (err) {
      console.warn('[cashfreeService] Secret decrypt fallback:', err.message);
      return '';
    }
  }
  return rawPlain;
}

/**
 * Multi-tenant SaaS credential resolution:
 * - If merchant configured their own Cashfree App ID in Settings -> Payments,
 *   ONLY their own encrypted Secret Key + chosen environment is used (no cross-tenant bleed).
 * - If merchant left store Cashfree keys blank, falls back to platform .env Sandbox credentials
 *   so new SaaS stores can test 1-click checkout out of the box.
 */
export function resolveCashfreeCredentials(store = {}, configs = {}) {
  const gatewaysList = Array.isArray(configs?.payment_gateways?.gateways)
    ? configs.payment_gateways.gateways
    : [];
  const gwRecord = gatewaysList.find((g) => g.id === 'cashfree') || {};

  const storeAppId = String(gwRecord.keyId || '').trim();
  const storeSecret = decryptGatewaySecretSafely(gwRecord);
  const storeEnv = String(gwRecord.environment || 'SANDBOX').toUpperCase() === 'PRODUCTION'
    ? 'PRODUCTION'
    : 'SANDBOX';

  if (storeAppId && storeSecret) {
    return {
      configured: true,
      source: 'store_settings',
      storeId: store?.id || '',
      appId: storeAppId,
      secretKey: storeSecret,
      environment: storeEnv,
      baseUrl: getCashfreeBaseUrl(storeEnv),
      active: Boolean(gwRecord.active),
    };
  }

  // Only allow platform fallback when merchant has NOT set a custom partial App ID
  if (!storeAppId) {
    const envAppId = String(process.env.CASHFREE_CLIENT_ID || '').trim();
    const envSecret = String(process.env.CASHFREE_CLIENT_SECRET || '').trim();
    const envMode = String(process.env.CASHFREE_ENV || 'SANDBOX').toUpperCase() === 'PRODUCTION'
      ? 'PRODUCTION'
      : 'SANDBOX';

    if (envAppId && envSecret) {
      return {
        configured: true,
        source: 'platform_env',
        storeId: store?.id || '',
        appId: envAppId,
        secretKey: envSecret,
        environment: envMode,
        baseUrl: getCashfreeBaseUrl(envMode),
        active: Boolean(gwRecord.active ?? true),
      };
    }
  }

  return {
    configured: false,
    source: storeAppId ? 'incomplete_store_settings' : 'unconfigured',
    storeId: store?.id || '',
    appId: storeAppId,
    secretKey: storeSecret,
    environment: storeEnv,
    baseUrl: getCashfreeBaseUrl(storeEnv),
    active: Boolean(gwRecord.active),
  };
}

function formatCashfreePhone(rawPhone = '') {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return '9999999999';
}

function buildCustomerId(customer = {}, fallbackId = 'shopper') {
  const base = customer.customerId || customer.phone || customer.email || fallbackId;
  const clean = String(base).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 46);
  return clean || `cust_${Date.now()}`;
}

export async function createCashfreeOrder({
  creds,
  orderId,
  amountInr,
  currency = 'INR',
  customer = {},
  returnUrl = '',
  notifyUrl = '',
  orderNote = '',
  orderTags = {},
}) {
  if (!creds?.appId || !creds?.secretKey) {
    throw new AppError('Cashfree credentials are not configured for this store.', {
      statusCode: 400,
      code: 'CASHFREE_NOT_CONFIGURED',
    });
  }

  const cleanTags = {};
  for (const [k, v] of Object.entries(orderTags || {})) {
    if (v !== undefined && v !== null && String(v).trim()) {
      cleanTags[String(k).slice(0, 40)] = String(v).slice(0, 250);
    }
  }

  const orderMeta = {};
  if (returnUrl && returnUrl.startsWith('https://')) orderMeta.return_url = returnUrl;
  if (notifyUrl && notifyUrl.startsWith('https://')) orderMeta.notify_url = notifyUrl;

  const payload = {
    order_id: orderId,
    order_amount: Number(Number(amountInr || 0).toFixed(2)),
    order_currency: currency || 'INR',
    customer_details: {
      customer_id: buildCustomerId(customer, orderId),
      customer_name: String(customer.name || 'Shopper').trim().slice(0, 100) || 'Shopper',
      customer_phone: formatCashfreePhone(customer.phone),
      customer_email: String(customer.email || 'shopper@cheetahcheckout.in').trim() || 'shopper@cheetahcheckout.in',
    },
    ...(Object.keys(orderMeta).length > 0 ? { order_meta: orderMeta } : {}),
    ...(orderNote ? { order_note: String(orderNote).slice(0, 250) } : {}),
    ...(Object.keys(cleanTags).length > 0 ? { order_tags: cleanTags } : {}),
  };

  const res = await fetch(`${creds.baseUrl}/orders`, {
    method: 'POST',
    headers: {
      'x-client-id': creds.appId,
      'x-client-secret': creds.secretKey,
      'x-api-version': CASHFREE_API_VERSION,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.order_id || !json.payment_session_id) {
    throw new AppError(json.message || 'Cashfree order creation failed.', {
      statusCode: res.status >= 400 && res.status < 500 ? 400 : 502,
      code: 'CASHFREE_ORDER_CREATE_FAILED',
      details: json,
    });
  }

  return {
    orderId: json.order_id,
    cfOrderId: json.cf_order_id ? String(json.cf_order_id) : '',
    paymentSessionId: json.payment_session_id,
    orderStatus: json.order_status || 'ACTIVE',
    orderExpiryTime: json.order_expiry_time || null,
    environment: creds.environment,
  };
}

export async function fetchCashfreeOrderStatus({ creds, orderId }) {
  if (!creds?.appId || !creds?.secretKey) {
    throw new AppError('Cashfree credentials are not configured for this store.', {
      statusCode: 400,
      code: 'CASHFREE_NOT_CONFIGURED',
    });
  }

  const headers = {
    'x-client-id': creds.appId,
    'x-client-secret': creds.secretKey,
    'x-api-version': CASHFREE_API_VERSION,
  };

  const [orderRes, paymentsRes] = await Promise.all([
    fetch(`${creds.baseUrl}/orders/${encodeURIComponent(orderId)}`, { headers }),
    fetch(`${creds.baseUrl}/orders/${encodeURIComponent(orderId)}/payments`, { headers }),
  ]);

  const orderJson = await orderRes.json().catch(() => ({}));
  if (!orderRes.ok || !orderJson.order_id) {
    throw new AppError(orderJson.message || `Unable to verify Cashfree order ${orderId}.`, {
      statusCode: orderRes.status === 404 ? 404 : 502,
      code: 'CASHFREE_ORDER_LOOKUP_FAILED',
      details: orderJson,
    });
  }

  const paymentsJson = await paymentsRes.json().catch(() => []);
  const paymentsList = Array.isArray(paymentsJson) ? paymentsJson : [];
  const successPayment =
    paymentsList.find((p) => String(p.payment_status || '').toUpperCase() === 'SUCCESS') || null;
  const latestPayment = paymentsList[0] || null;
  const isPaid = String(orderJson.order_status || '').toUpperCase() === 'PAID';

  return {
    isPaid,
    orderStatus: String(orderJson.order_status || '').toUpperCase(),
    orderAmount: Number(orderJson.order_amount || 0),
    orderCurrency: orderJson.order_currency || 'INR',
    cfOrderId: orderJson.cf_order_id ? String(orderJson.cf_order_id) : '',
    order: orderJson,
    payments: paymentsList,
    paidPayment: successPayment,
    latestPayment,
  };
}

export async function createCashfreePaymentLink({
  creds,
  linkId,
  amountInr,
  currency = 'INR',
  customer = {},
  purpose = 'Complete your order on CheetahCheckout',
  returnUrl = '',
  notifyUrl = '',
  expiryHours = 72,
  linkNotes = {},
}) {
  if (!creds?.appId || !creds?.secretKey) {
    throw new AppError('Cashfree credentials are not configured for this store.', {
      statusCode: 400,
      code: 'CASHFREE_NOT_CONFIGURED',
    });
  }

  const expiryIso = new Date(Date.now() + Math.max(1, Number(expiryHours || 72)) * 3600 * 1000).toISOString();
  const cleanNotes = {};
  for (const [k, v] of Object.entries(linkNotes || {})) {
    if (v !== undefined && v !== null && String(v).trim()) {
      cleanNotes[String(k).slice(0, 40)] = String(v).slice(0, 250);
    }
  }

  const linkMeta = {};
  if (returnUrl && returnUrl.startsWith('https://')) linkMeta.return_url = returnUrl;
  if (notifyUrl && notifyUrl.startsWith('https://')) linkMeta.notify_url = notifyUrl;

  const payload = {
    link_id: linkId,
    link_amount: Number(Math.max(1, Number(amountInr || 0)).toFixed(2)),
    link_currency: currency || 'INR',
    link_purpose: String(purpose || 'Abandoned Cart Recovery').slice(0, 500),
    customer_details: {
      customer_name: String(customer.name || 'Shopper').trim().slice(0, 100) || 'Shopper',
      customer_phone: formatCashfreePhone(customer.phone),
      ...(customer.email ? { customer_email: String(customer.email).trim() } : {}),
    },
    link_expiry_time: expiryIso,
    link_notify: {
      send_sms: false,
      send_email: false,
    },
    ...(Object.keys(linkMeta).length > 0 ? { link_meta: linkMeta } : {}),
    ...(Object.keys(cleanNotes).length > 0 ? { link_notes: cleanNotes } : {}),
  };

  const res = await fetch(`${creds.baseUrl}/links`, {
    method: 'POST',
    headers: {
      'x-client-id': creds.appId,
      'x-client-secret': creds.secretKey,
      'x-api-version': CASHFREE_API_VERSION,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.link_url) {
    throw new AppError(json.message || 'Cashfree payment link generation failed.', {
      statusCode: res.status >= 400 && res.status < 500 ? 400 : 502,
      code: 'CASHFREE_LINK_CREATE_FAILED',
      details: json,
    });
  }

  return {
    cfLinkId: json.cf_link_id ? String(json.cf_link_id) : '',
    linkId: json.link_id || linkId,
    linkUrl: json.link_url,
    linkStatus: json.link_status || 'ACTIVE',
    linkExpiryTime: json.link_expiry_time || expiryIso,
    environment: creds.environment,
  };
}

export async function fetchCashfreePaymentLink({ creds, linkId }) {
  if (!creds?.appId || !creds?.secretKey) return null;
  const res = await fetch(`${creds.baseUrl}/links/${encodeURIComponent(linkId)}`, {
    headers: {
      'x-client-id': creds.appId,
      'x-client-secret': creds.secretKey,
      'x-api-version': CASHFREE_API_VERSION,
    },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) return null;
  return json;
}

export async function testCashfreeCredentials({ appId, secretKey, environment = 'SANDBOX' }) {
  const cleanAppId = String(appId || '').trim();
  const cleanSecret = String(secretKey || '').trim();
  const cleanEnv = String(environment || 'SANDBOX').toUpperCase() === 'PRODUCTION' ? 'PRODUCTION' : 'SANDBOX';
  const baseUrl = getCashfreeBaseUrl(cleanEnv);

  if (!cleanAppId || !cleanSecret) {
    throw new AppError('Cashfree App ID and Secret Key are required to test connection.', {
      statusCode: 400,
      code: 'CASHFREE_CREDENTIALS_REQUIRED',
    });
  }

  // Probe Cashfree auth without creating any dummy order:
  // Valid keys -> 404 (order not found); Invalid keys -> 401/403 (auth failed)
  const probeUrl = `${baseUrl}/orders/__cheetah_auth_probe__`;
  const res = await fetch(probeUrl, {
    method: 'GET',
    headers: {
      'x-client-id': cleanAppId,
      'x-client-secret': cleanSecret,
      'x-api-version': CASHFREE_API_VERSION,
    },
  });

  const json = await res.json().catch(() => ({}));
  if (res.status === 401 || res.status === 403) {
    return {
      connected: false,
      environment: cleanEnv,
      statusCode: res.status,
      message: json.message || 'Cashfree authentication failed. Check App ID, Secret Key, and Environment.',
    };
  }

  if (res.status === 404 || res.ok) {
    return {
      connected: true,
      environment: cleanEnv,
      statusCode: 200,
      message: `Connected to Cashfree ${cleanEnv === 'PRODUCTION' ? 'Production' : 'Sandbox (Free Test)'} API successfully.`,
    };
  }

  return {
    connected: false,
    environment: cleanEnv,
    statusCode: res.status,
    message: json.message || `Cashfree returned status ${res.status}.`,
  };
}

export function verifyCashfreeWebhookSignature({ rawBody = '', timestamp = '', signature = '', secret = '' }) {
  const sig = String(signature || '').trim();
  const ts = String(timestamp || '').trim();
  const sec = String(secret || '').trim();
  if (!sig || !ts || !sec) return false;

  const signedPayload = `${ts}${rawBody}`;
  const expected = crypto.createHmac('sha256', sec).update(signedPayload).digest('base64');

  const bufA = Buffer.from(sig, 'utf8');
  const bufB = Buffer.from(expected, 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function upsertPaymentTransaction(row = {}) {
  if (!supabase || !row.store_id || !row.gateway_order_id) return null;
  try {
    const { data, error } = await supabase
      .from('payment_transactions')
      .upsert(row, { onConflict: 'store_id,gateway_order_id' })
      .select('*')
      .maybeSingle();
    if (error) {
      if (isMissingPaymentTableError(error)) return null;
      console.warn('[payment_transactions] upsert skipped:', error.message);
      return null;
    }
    return data;
  } catch (err) {
    if (!isMissingPaymentTableError(err)) {
      console.warn('[payment_transactions] upsert err:', err.message);
    }
    return null;
  }
}

export async function findPaymentTransactionByOrderOrLink({ orderId = '', linkId = '' }) {
  if (!supabase || (!orderId && !linkId)) return null;
  try {
    if (orderId) {
      const { data, error } = await supabase
        .from('payment_transactions')
        .select('*')
        .eq('gateway_order_id', orderId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error && isMissingPaymentTableError(error)) return null;
      if (data) return data;
    }
    if (linkId) {
      const { data, error } = await supabase
        .from('payment_transactions')
        .select('*')
        .eq('payment_link_id', linkId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error && isMissingPaymentTableError(error)) return null;
      if (data) return data;
    }
    return null;
  } catch {
    return null;
  }
}
