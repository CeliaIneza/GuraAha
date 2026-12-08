const rawApiUrl = (import.meta.env?.VITE_API_URL || '').trim().replace(/\/+$/, '');
export const API_BASE = rawApiUrl
  ? rawApiUrl.endsWith('/api/v1')
    ? rawApiUrl
    : `${rawApiUrl}/api/v1`
  : '/api/v1';

export const BACKEND_ORIGIN = rawApiUrl
  ? rawApiUrl.replace(/\/api\/v1$/, '')
  : '';

export const ACCESS_KEY = 'guraaha_access_token';
export const REFRESH_KEY = 'guraaha_refresh_token';
export const USER_KEY = 'guraaha_user';
export const ACTIVITY_KEY = 'guraaha_last_activity_at';

export function touchActivity() {
  safeStorage.setItem(ACTIVITY_KEY, String(Date.now()));
}

// Safe cross-browser storage fallback (handles Safari Private Mode, iOS/Android WebViews, strict tracking prevention)
const memoryStore = new Map();

export const safeStorage = {
  getItem(key) {
    try {
      const val = window.localStorage.getItem(key);
      if (val !== null) return val;
    } catch {
      // ignore storage access errors
    }
    return memoryStore.get(key) ?? null;
  },
  setItem(key, value) {
    memoryStore.set(key, String(value));
    try {
      window.localStorage.setItem(key, String(value));
    } catch {
      // ignore quota/private mode errors
    }
  },
  removeItem(key) {
    memoryStore.delete(key);
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore errors
    }
  },
};

export function getAccessToken() {
  return safeStorage.getItem(ACCESS_KEY);
}

export function getStoredUser() {
  try {
    const raw = safeStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setSession({ accessToken, refreshToken, user }) {
  if (accessToken) safeStorage.setItem(ACCESS_KEY, accessToken);
  if (refreshToken) safeStorage.setItem(REFRESH_KEY, refreshToken);
  if (user) safeStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  safeStorage.removeItem(ACCESS_KEY);
  safeStorage.removeItem(REFRESH_KEY);
  safeStorage.removeItem(USER_KEY);
}

let refreshInFlight = null;

export async function refreshSession() {
  if (refreshInFlight) return refreshInFlight;

  const refreshToken = safeStorage.getItem(REFRESH_KEY);
  if (!refreshToken) {
    clearSession();
    throw new Error('Session expired');
  }

  refreshInFlight = fetch(`${API_BASE}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })
    .then(async (res) => {
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        clearSession();
        throw new Error(json.message || 'Session expired');
      }
      setSession(json.data);
      return json.data;
    })
    .finally(() => {
      refreshInFlight = null;
    });

  return refreshInFlight;
}

export async function api(path, options = {}) {
  const {
    method = 'GET',
    body,
    auth = false,
    form = false,
    retry = true,
  } = options;

  const headers = { Accept: 'application/json' };
  if (!form && body !== undefined) headers['Content-Type'] = 'application/json';

  const token = getAccessToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
    touchActivity();
  } else if (auth) {
    throw new Error('Please log in to continue');
  }

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: form ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(
      'Network connection interrupted while reaching the server. Please check your internet connection and try again.'
    );
  }

  if (res.status === 401 && retry && safeStorage.getItem(REFRESH_KEY)) {
    await refreshSession();
    return api(path, { ...options, retry: false });
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(
      res.status === 413
        ? 'Uploaded file exceeds the server size limit. Please use a smaller file or YouTube link.'
        : json.message || 'Request failed'
    );
    error.status = res.status;
    error.details = json.errors;
    throw error;
  }

  return json;
}

export async function uploadFormWithProgress(
  path,
  formData,
  { method = 'POST', onProgress, timeoutMs = 180000, retry = true } = {}
) {
  const token = getAccessToken();
  if (!token) {
    throw new Error('Please log in to continue');
  }
  touchActivity();

  const attempt = () =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open(method, `${API_BASE}${path}`, true);
      xhr.timeout = timeoutMs;
      xhr.setRequestHeader('Accept', 'application/json');
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);

      if (xhr.upload && typeof onProgress === 'function') {
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable && ev.total > 0) {
            onProgress(Math.min(100, Math.round((ev.loaded / ev.total) * 100)));
          }
        };
      }

      xhr.onload = () => {
        let json = {};
        try {
          json = xhr.responseText ? JSON.parse(xhr.responseText) : {};
        } catch {
          json = {};
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(json);
          return;
        }
        const message =
          xhr.status === 413
            ? 'The file is larger than the server upload limit. Please try a smaller file or add a YouTube video link instead.'
            : json.message || `Upload failed (HTTP ${xhr.status})`;
        const err = new Error(message);
        err.status = xhr.status;
        err.details = json.errors;
        reject(err);
      };

      xhr.onerror = () => {
        const err = new Error(
          'Network connection dropped during upload. Check your internet signal and try again.'
        );
        err.status = 0;
        reject(err);
      };

      xhr.ontimeout = () => {
        const err = new Error(
          'Upload timed out due to a slow connection. Try fewer large files at once or use a YouTube video link.'
        );
        err.status = 408;
        reject(err);
      };

      xhr.send(formData);
    });

  try {
    return await attempt();
  } catch (err) {
    if (err?.status === 401 && retry && safeStorage.getItem(REFRESH_KEY)) {
      await refreshSession();
      return uploadFormWithProgress(path, formData, {
        method,
        onProgress,
        timeoutMs,
        retry: false,
      });
    }
    throw err;
  }
}
