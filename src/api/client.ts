// Token Storage Keys
export const ACCESS_TOKEN_KEY = 'secure_auth_access_token';
export const REFRESH_TOKEN_KEY = 'secure_auth_refresh_token';

export const API_BASE_URL = (import.meta.env.AUTH_API as string) || (import.meta.env.VITE_AUTH_API as string) || 'http://localhost:5000';

const getCleanApiUrl = () => {
  return API_BASE_URL.trim().replace(/\/$/, '');
};

// Handle silent token refresh
const handleTokenRefresh = async (): Promise<boolean> => {
  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) return false;

  try {
    const res = await fetch(`${getCleanApiUrl()}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });

    if (res.ok) {
      const data = await res.json();
      localStorage.setItem(ACCESS_TOKEN_KEY, data.accessToken);
      return true;
    }
  } catch (err) {
    console.error('Error refreshing token', err);
  }
  return false;
};

// Custom Fetch Client
export const apiClient = async (endpoint: string, options: RequestInit = {}) => {
  const url = `${getCleanApiUrl()}${endpoint}`;
  const headers = new Headers(options.headers || {});
  
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const token = localStorage.getItem(ACCESS_TOKEN_KEY);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  options.headers = headers;
  let response = await fetch(url, options);

  // Intercept 401 Unauthorized errors
  if (response.status === 401 && localStorage.getItem(REFRESH_TOKEN_KEY)) {
    console.log('Access token expired. Refreshing token...');
    const refreshed = await handleTokenRefresh();
    if (refreshed) {
      const newHeaders = new Headers(options.headers);
      newHeaders.set('Authorization', `Bearer ${localStorage.getItem(ACCESS_TOKEN_KEY)}`);
      options.headers = newHeaders;
      response = await fetch(url, options);
    } else {
      // Force user logout
      localStorage.removeItem(ACCESS_TOKEN_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
      window.dispatchEvent(new Event('auth-logout'));
      throw new Error('Session expired');
    }
  }

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'An error occurred');
  }

  return data;
};
