// Token Storage Keys
export const ACCESS_TOKEN_KEY = 'secure_auth_access_token';
export const REFRESH_TOKEN_KEY = 'secure_auth_refresh_token';

export const API_BASE_URL = (import.meta.env.AUTH_API as string) || (import.meta.env.VITE_AUTH_API as string) || 'http://localhost:5000';

const ENCRYPTION_KEY = 'super_secret_localstorage_salt_key_123';

// Obfuscate / Encrypt text using a XOR + Base64 cipher
const encrypt = (text: string): string => {
  const textChars = Array.from(text).map(c => c.charCodeAt(0));
  const keyChars = Array.from(ENCRYPTION_KEY).map(c => c.charCodeAt(0));
  const encryptedChars = textChars.map((c, i) => c ^ keyChars[i % keyChars.length]);
  return btoa(String.fromCharCode(...encryptedChars));
};

// Deobfuscate / Decrypt text
const decrypt = (encoded: string): string => {
  try {
    const text = atob(encoded);
    const textChars = Array.from(text).map(c => c.charCodeAt(0));
    const keyChars = Array.from(ENCRYPTION_KEY).map(c => c.charCodeAt(0));
    const decryptedChars = textChars.map((c, i) => c ^ keyChars[i % keyChars.length]);
    return String.fromCharCode(...decryptedChars);
  } catch (e) {
    return '';
  }
};

// Encrypted LocalStorage Wrappers
export const getStoredToken = (key: string): string => {
  const value = localStorage.getItem(key);
  if (!value) return '';
  return decrypt(value);
};

export const setStoredToken = (key: string, value: string): void => {
  localStorage.setItem(key, encrypt(value));
};

export const removeStoredToken = (key: string): void => {
  localStorage.removeItem(key);
};

const getCleanApiUrl = () => {
  return API_BASE_URL.trim().replace(/\/$/, '');
};

// Handle silent token refresh
const handleTokenRefresh = async (): Promise<boolean> => {
  const refreshToken = getStoredToken(REFRESH_TOKEN_KEY);
  if (!refreshToken) return false;

  try {
    const res = await fetch(`${getCleanApiUrl()}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });

    if (res.ok) {
      const data = await res.json();
      setStoredToken(ACCESS_TOKEN_KEY, data.accessToken);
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

  const token = getStoredToken(ACCESS_TOKEN_KEY);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  options.headers = headers;
  let response = await fetch(url, options);

  // Intercept 401 Unauthorized errors
  if (response.status === 401 && getStoredToken(REFRESH_TOKEN_KEY)) {
    console.log('Access token expired. Refreshing token...');
    const refreshed = await handleTokenRefresh();
    if (refreshed) {
      const newHeaders = new Headers(options.headers);
      newHeaders.set('Authorization', `Bearer ${getStoredToken(ACCESS_TOKEN_KEY)}`);
      options.headers = newHeaders;
      response = await fetch(url, options);
    } else {
      // Force user logout
      removeStoredToken(ACCESS_TOKEN_KEY);
      removeStoredToken(REFRESH_TOKEN_KEY);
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
