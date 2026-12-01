const RAW_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

export function getAuthToken() {
  return localStorage.getItem('cheetah_auth_token') || '';
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem('cheetah_auth_token', token);
  } else {
    localStorage.removeItem('cheetah_auth_token');
  }
}

export async function apiRequest(path, { method = 'GET', body, headers = {} } = {}) {
  const token = getAuthToken();
  const url = `${RAW_BASE}${path}`;

  const res = await fetch(url, {
    method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.message || `Request failed (${res.status})`);
    error.status = res.status;
    error.data = data;
    throw error;
  }

  return data;
}
