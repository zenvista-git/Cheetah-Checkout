import { apiRequest } from './api';

export function fetchDashboardOverview(rangeOrWindow = '7d') {
  if (typeof rangeOrWindow === 'object' && rangeOrWindow !== null) {
    const params = new URLSearchParams({
      range: rangeOrWindow.rangeKey || '7d',
    });
    if (rangeOrWindow.fromDate) params.set('fromDate', rangeOrWindow.fromDate);
    if (rangeOrWindow.toDate) params.set('toDate', rangeOrWindow.toDate);
    return apiRequest(`/api/dashboard/overview?${params.toString()}`);
  }
  return apiRequest(`/api/dashboard/overview?range=${encodeURIComponent(rangeOrWindow)}`);
}
