import { apiRequest } from './api';

export function createDefaultRtoConfig() {
  return {
    awbSync: {
      lastFileName: '',
      syncedRows: 0,
      lastSyncedAt: '',
      lastSummary: null,
    },
    codAvailability: {
      collectionFilteringEnabled: false,
      collectionRuleMode: 'block',
      blockedCollections: [],
      pincodeFilteringEnabled: false,
      pincodeRuleMode: 'block',
      pincodeFileName: '',
      blockedPincodes: [],
      userFilteringEnabled: false,
      userRuleMode: 'block',
      blockedUsers: [],
    },
    partialCod: {
      enabled: false,
      minOrderValue: 999,
      percentage: 15,
      fixedAmount: 199,
      chargeMode: 'pct_excluding_cod',
    },
  };
}

export function fetchRtoConfig() {
  return apiRequest('/api/rto');
}

export function saveRtoConfig(config) {
  return apiRequest('/api/rto', {
    method: 'PUT',
    body: config,
  });
}

export function syncRtoCollections() {
  return apiRequest('/api/rto/collections/sync', { method: 'POST' });
}

export function searchRtoCustomers(q = '') {
  const qs = q ? `?q=${encodeURIComponent(q)}` : '';
  return apiRequest(`/api/rto/customers${qs}`);
}

export function fetchAwbSampleCsv() {
  return apiRequest('/api/rto/awb-sample');
}

export function uploadAwbSyncCsv({ fileName, csvText }) {
  return apiRequest('/api/rto/awb-sync', {
    method: 'POST',
    body: { fileName, csvText },
  });
}
