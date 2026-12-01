import { apiRequest } from './api';

export function updateStoreSettings(payload) {
  return apiRequest('/api/stores/me', {
    method: 'PATCH',
    body: payload,
  });
}
