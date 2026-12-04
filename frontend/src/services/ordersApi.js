import { apiRequest } from './api';

export function fetchOrders({
  search = '',
  searchField = 'all',
  status = 'all',
  paymentMode = 'all',
  fulfillmentStatus = 'all',
  minAmount = '',
  maxAmount = '',
  fromDate = '',
  toDate = '',
  sortBy = 'created_at',
  sortDir = 'desc',
  page = 1,
  limit = 10,
} = {}) {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (searchField && searchField !== 'all') params.set('searchField', searchField);
  if (status && status !== 'all') params.set('status', status);
  if (paymentMode && paymentMode !== 'all') params.set('paymentMode', paymentMode);
  if (fulfillmentStatus && fulfillmentStatus !== 'all') params.set('fulfillmentStatus', fulfillmentStatus);
  if (minAmount !== '' && minAmount !== null && minAmount !== undefined) params.set('minAmount', String(minAmount));
  if (maxAmount !== '' && maxAmount !== null && maxAmount !== undefined) params.set('maxAmount', String(maxAmount));
  if (fromDate) params.set('fromDate', fromDate);
  if (toDate) params.set('toDate', toDate);
  if (sortBy) params.set('sortBy', sortBy);
  if (sortDir) params.set('sortDir', sortDir);
  params.set('page', String(page));
  params.set('limit', String(limit));
  const qs = params.toString();
  return apiRequest(`/api/orders?${qs}`);
}

export function fetchOrderDetails(orderId) {
  const cleanId = encodeURIComponent(String(orderId).replace(/^#/, ''));
  return apiRequest(`/api/orders/${cleanId}`);
}

export function postOrderComment(orderId, message) {
  return apiRequest(`/api/orders/${encodeURIComponent(orderId)}/timeline`, {
    method: 'POST',
    body: { message },
  });
}

export function updateOrderStatus(orderId, payload) {
  return apiRequest(`/api/orders/${encodeURIComponent(orderId)}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function fetchProductCatalog(q = '') {
  const qs = q ? `?q=${encodeURIComponent(q)}` : '';
  return apiRequest(`/api/orders/catalog/products${qs}`);
}
