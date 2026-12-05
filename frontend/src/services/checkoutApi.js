import { apiRequest } from './api';

export function fetchStorefrontCatalog(shop, q = '') {
  const params = new URLSearchParams({ shop: shop || '' });
  if (q) params.set('q', q);
  return apiRequest(`/api/checkout/catalog?${params.toString()}`);
}

export function upsertCheckoutSession(payload) {
  return apiRequest('/api/checkout/session', { method: 'POST', body: payload });
}

export function sendCheckoutOtp(payload) {
  return apiRequest('/api/checkout/otp/send', { method: 'POST', body: payload });
}

export function verifyCheckoutOtp(payload) {
  return apiRequest('/api/checkout/otp/verify', { method: 'POST', body: payload });
}

export function fetchCheckoutQuote(payload) {
  return apiRequest('/api/checkout/quote', { method: 'POST', body: payload });
}

export function initiateCheckoutPayment(payload) {
  return apiRequest('/api/checkout/payment/initiate', { method: 'POST', body: payload });
}

export function verifyCheckoutPayment(payload) {
  return apiRequest('/api/checkout/payment/verify', { method: 'POST', body: payload });
}

export function recordCheckoutAbandonment(payload) {
  return apiRequest('/api/checkout/abandon', { method: 'POST', body: payload });
}

export function fetchCheckoutRecoverySnapshot(recoverId, shop, rt = '') {
  const params = new URLSearchParams({ shop: shop || '' });
  if (rt) params.set('rt', rt);
  return apiRequest(`/api/checkout/recovery/${encodeURIComponent(recoverId)}?${params.toString()}`);
}

export function verifyCashfreePaymentLink(payload) {
  return apiRequest('/api/checkout/payment-link/verify', { method: 'POST', body: payload });
}

export function fetchShopifyScriptTagStatus() {
  return apiRequest('/api/shopify/script-tag');
}

export function installShopifyScriptTag(scriptUrl) {
  return apiRequest('/api/shopify/script-tag/install', {
    method: 'POST',
    body: scriptUrl ? { scriptUrl } : {},
  });
}

export function uninstallShopifyScriptTag() {
  return apiRequest('/api/shopify/script-tag', { method: 'DELETE' });
}
