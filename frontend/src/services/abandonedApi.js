import { apiRequest } from './api';

export function fetchAbandonedCheckouts({
  search = '',
  searchField = 'all',
  sessionState = 'all',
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
  if (sessionState && sessionState !== 'all') params.set('sessionState', sessionState);
  if (minAmount !== '' && minAmount !== null && minAmount !== undefined) params.set('minAmount', String(minAmount));
  if (maxAmount !== '' && maxAmount !== null && maxAmount !== undefined) params.set('maxAmount', String(maxAmount));
  if (fromDate) params.set('fromDate', fromDate);
  if (toDate) params.set('toDate', toDate);
  if (sortBy) params.set('sortBy', sortBy);
  if (sortDir) params.set('sortDir', sortDir);
  params.set('page', String(page));
  params.set('limit', String(limit));
  return apiRequest(`/api/abandoned?${params.toString()}`);
}

export function fetchAbandonedDetails(checkoutKey) {
  return apiRequest(`/api/abandoned/${encodeURIComponent(String(checkoutKey || ''))}`);
}

export function postAbandonedComment(checkoutId, message) {
  return apiRequest(`/api/abandoned/${encodeURIComponent(checkoutId)}/comments`, {
    method: 'POST',
    body: { message },
  });
}

export function sendRecoveryNudge(checkoutId, channel = 'WhatsApp', includeCashfreeLink = true) {
  return apiRequest(`/api/abandoned/${encodeURIComponent(checkoutId)}/nudge`, {
    method: 'POST',
    body: { channel, includeCashfreeLink },
  });
}
