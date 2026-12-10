import axios from 'axios';
import { useAuthStore } from '@/features/auth/store/authStore';
import { queryClient } from '@/api/queryClient';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/wp-json/tm/v1';

const apiClient = axios.create({
  baseURL,
});

/** No auth headers — use for public /auth/* flows so a stored admin session does not affect reset/login. */
export const publicApiClient = axios.create({
  baseURL,
});

// axios has no router or toast access, so App.tsx registers these two at startup.
// Default navigation is a full page load: it works before registration and also resets all state.
let navigateTo: (path: string) => void = (path) => window.location.assign(path);
let notifyForbidden: (() => void) | null = null;

export const setSessionNavigator = (fn: (path: string) => void) => {
  navigateTo = fn;
};

export const setForbiddenNotifier = (fn: (() => void) | null) => {
  notifyForbidden = fn;
};

// Several requests are usually refused at once (every panel polls); one message is enough.
const FORBIDDEN_NOTICE_COOLDOWN_MS = 5000;
let lastForbiddenNotice = 0;

const showForbiddenNotice = () => {
  const now = Date.now();
  if (!notifyForbidden || now - lastForbiddenNotice < FORBIDDEN_NOTICE_COOLDOWN_MS) return;
  lastForbiddenNotice = now;
  notifyForbidden();
};

// Only these two codes mean "the nonce expired". Any other 403 (e.g. rest_forbidden) is a real
// permission refusal that a new nonce cannot fix.
const NONCE_ERROR_CODES = ['invalid_nonce', 'rest_cookie_invalid_nonce'];

// 'unauthorized' is kept apart from 'failed': WordPress answers 403 invalid-nonce when the login
// behind the stored nonce is gone, so a 401 on the refresh is how a dead session shows up there.
type NonceRefreshResult = 'refreshed' | 'unauthorized' | 'failed';

// One refresh serves every request that fails with a nonce error while it is running.
let nonceRefresh: Promise<NonceRefreshResult> | null = null;

const refreshNonce = (): Promise<NonceRefreshResult> => {
  if (!nonceRefresh) {
    const run = async (): Promise<NonceRefreshResult> => {
      const { token } = useAuthStore.getState();
      if (!token) return 'failed';
      try {
        const { data } = await axios.post(`${baseURL}/auth/nonce`, {}, {
          headers: { 'Authorization': `Basic ${token}` }
        });
        if (data.success && data.data?.nonce) {
          useAuthStore.getState().setNonce(data.data.nonce);
          return 'refreshed';
        }
        console.error('Nonce refresh answered without a nonce:', data);
        return 'failed';
      } catch (refreshError) {
        console.error('Nonce refresh failed:', refreshError);
        return axios.isAxiosError(refreshError) && refreshError.response?.status === 401 ? 'unauthorized' : 'failed';
      }
    };
    // Cleared in finally on the outer promise: `run` can finish before this assignment happens
    // (no token), and clearing inside it would then leave a settled promise cached forever.
    nonceRefresh = run().finally(() => {
      nonceRefresh = null;
    });
  }
  return nonceRefresh;
};

type SessionState = 'valid' | 'expired' | 'unknown';

// One shared probe: many requests get 401 together, and each must not spawn its own check.
let sessionProbe: Promise<SessionState> | null = null;

const probeSession = (): Promise<SessionState> => {
  if (!sessionProbe) {
    const run = async (): Promise<SessionState> => {
      const { token } = useAuthStore.getState();
      try {
        // Raw axios, not apiClient: a 401 here must not enter this interceptor again.
        await axios.get(`${baseURL}/auth/user`, { headers: { 'Authorization': `Basic ${token}` } });
        return 'valid';
      } catch (probeError) {
        if (axios.isAxiosError(probeError) && probeError.response?.status === 401) {
          return 'expired';
        }
        // Network error, 5xx, ...: this says nothing about the login, and only a 401 may end a session.
        console.warn('Session probe inconclusive:', probeError);
        return 'unknown';
      }
    };
    sessionProbe = run().finally(() => {
      sessionProbe = null;
    });
  }
  return sessionProbe;
};

const endSession = () => {
  // Concurrent 401s all reach here after the shared probe; only the first finds a token to clear.
  if (!useAuthStore.getState().token) return;
  useAuthStore.getState().logout();
  queryClient.clear();
  // logout() makes ProtectedRoute redirect to a bare /login in the render that follows. Navigating
  // now would be overwritten by it and the reason lost, so wait until that redirect has landed.
  setTimeout(() => navigateTo('/login?reason=expired'), 0);
};

apiClient.interceptors.request.use(
  (config) => {
    const { token, nonce } = useAuthStore.getState();
    if (token) {
      config.headers['Authorization'] = `Basic ${token}`;
    }
    if (nonce) {
      config.headers['X-WP-Nonce'] = nonce;
      console.log('Added nonce from useAuthStore:', nonce);
    }
    return config;
  },
  (error) => {
    console.error('Request error:', error);
    return Promise.reject(error);
  }
);

apiClient.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    if (status === 401 && originalRequest) {
      // No token: already logged out (a late answer to an earlier request), nothing left to end.
      if (!useAuthStore.getState().token || originalRequest._sessionRetried) {
        return Promise.reject(error);
      }
      const session = await probeSession();
      if (session === 'valid') {
        originalRequest._sessionRetried = true;
        return apiClient(originalRequest);
      }
      if (session === 'expired') {
        endSession();
      }
      return Promise.reject(error);
    }

    if (status === 403 && originalRequest) {
      const isNonceError = NONCE_ERROR_CODES.includes(error.response?.data?.code);
      if (!isNonceError) {
        // A permission refusal never retries and never logs out (F2).
        showForbiddenNotice();
        return Promise.reject(error);
      }
      if (originalRequest._retry) {
        return Promise.reject(error);
      }
      originalRequest._retry = true;
      const refreshed = await refreshNonce();
      if (refreshed === 'refreshed') {
        return apiClient(originalRequest);
      }
      // The token check skips the probe when a concurrent request already ended the session.
      if (refreshed === 'unauthorized' && useAuthStore.getState().token && (await probeSession()) === 'expired') {
        endSession();
      }
      // The caller should see why its own request failed, not why the refresh did.
      return Promise.reject(error);
    }

    return Promise.reject(error);
  }
);

export default apiClient;
