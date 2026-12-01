import { apiRequest } from './api';

export function fetchDashboardOverview(range = '7d') {
  return apiRequest(`/api/dashboard/overview?range=${encodeURIComponent(range)}`);
}
