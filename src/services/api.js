const API_BASE_URL = String(import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE !== 'false';
const TOKEN_KEY = 'tourgo_token';

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export async function apiRequest(path, options = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers = new Headers(options.headers || {});
  if (options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) headers.set('Authorization', `Bearer ${token}`);

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  } catch (error) {
    throw new ApiError('Could not reach TOURGO. Check your connection and API URL.', 0, error);
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (response.status === 401) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem('tourgo_user');
    window.dispatchEvent(new Event('tourgo:unauthorized'));
    throw new ApiError(data?.message || 'Your session has expired. Please sign in again.', 401, data);
  }
  if (!response.ok) {
    const reason = data?.message || data?.error || `Request failed (${response.status}).`;
    throw new ApiError(`${options.method || 'GET'} ${path}: ${reason}`, response.status, data);
  }
  if (typeof data === 'string' && /^\s*<(?:!doctype\s+html|html)\b/i.test(data)) {
    throw new ApiError('The API returned an HTML page instead of a response. Check VITE_API_BASE_URL and the endpoint.', 502, data);
  }
  return data;
}

export const api = {
  get: (path) => apiRequest(path),
  post: (path, body) => apiRequest(path, { method: 'POST', body: JSON.stringify(body) }),
  patch: (path, body) => apiRequest(path, { method: 'PATCH', body: JSON.stringify(body) }),
};

export function listFrom(data, key) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[key])) return data[key];
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.data?.[key])) return data.data[key];
  if (Array.isArray(data?.items)) return data.items;
  if (typeof data === 'string') {
    throw new ApiError('The API returned an unexpected response. Check VITE_API_BASE_URL and the endpoint.', 502, data);
  }
  return [];
}
