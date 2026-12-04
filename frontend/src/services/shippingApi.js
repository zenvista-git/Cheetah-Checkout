import { apiRequest } from './api';

export function formatConditionRange(type, conditions = []) {
  if (!Array.isArray(conditions) || conditions.length === 0) return '—';
  const c = conditions[0];
  if (type === 'price') {
    const minTxt = `₹${Number(c.min || 0).toLocaleString('en-IN')}`;
    const maxTxt =
      c.max !== '' && c.max !== null && c.max !== undefined
        ? `₹${Number(c.max).toLocaleString('en-IN')}`
        : 'Above';
    return `Orders from ${minTxt} - ${maxTxt}`;
  }
  const maxTxt = c.max !== '' && c.max !== null && c.max !== undefined ? `${c.max}kg` : 'Above';
  return `Orders from ${c.min || 0}kg - ${maxTxt}`;
}

export function fetchShippingProfiles() {
  return apiRequest('/api/shipping/profiles');
}

export function syncShippingProfiles() {
  return apiRequest('/api/shipping/sync', { method: 'POST' });
}

export function fetchShippingProfileById(profileId) {
  return apiRequest(`/api/shipping/profiles/${encodeURIComponent(profileId)}`);
}

export function addShippingZone(profileId, { name, subtitle = '' }) {
  return apiRequest(`/api/shipping/profiles/${encodeURIComponent(profileId)}/zones`, {
    method: 'POST',
    body: { name, subtitle },
  });
}

export function deleteShippingZone(profileId, zoneId) {
  return apiRequest(
    `/api/shipping/profiles/${encodeURIComponent(profileId)}/zones/${encodeURIComponent(zoneId)}`,
    { method: 'DELETE' }
  );
}

export function toggleShippingRateActive(profileId, zoneId, rateId) {
  return apiRequest(
    `/api/shipping/profiles/${encodeURIComponent(profileId)}/zones/${encodeURIComponent(
      zoneId
    )}/rates/${encodeURIComponent(rateId)}/toggle`,
    { method: 'PATCH' }
  );
}

export function deleteShippingRate(profileId, zoneId, rateId) {
  return apiRequest(
    `/api/shipping/profiles/${encodeURIComponent(profileId)}/zones/${encodeURIComponent(
      zoneId
    )}/rates/${encodeURIComponent(rateId)}`,
    { method: 'DELETE' }
  );
}

export function saveShippingRate(profileId, zoneId, ratePayload) {
  return apiRequest(
    `/api/shipping/profiles/${encodeURIComponent(profileId)}/zones/${encodeURIComponent(zoneId)}/rates`,
    {
      method: 'POST',
      body: ratePayload,
    }
  );
}
