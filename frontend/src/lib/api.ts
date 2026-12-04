import axios from 'axios';
import { store } from '@/store';
import { logout } from '@/store/authSlice';
import { NETWORK_MESSAGE, markReported } from './errors';
import { toast } from './toast';

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Do not show a toast for a failure of this request: the caller has its own, quieter way to cope. */
    quiet?: boolean;
  }
}

/** Empty in dev (Vite proxies /api); the deployed API origin in production builds. */
const origin = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';

export const api = axios.create({ baseURL: `${origin}/api/v1`, timeout: 20_000 });

type Handler = () => void;
let unauthorizedHandler: Handler | null = null;
/** The router registers what to do after a 401 (clear caches, go to /login). */
export const onUnauthorized = (handler: Handler) => {
  unauthorizedHandler = handler;
};

api.interceptors.request.use((config) => {
  const { token } = store.getState().auth;
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // A request the page itself cancelled is not a failure.
    if (axios.isCancel(error)) return Promise.reject(error);
    const status = error?.response?.status as number | undefined;
    const quiet = !!error?.config?.quiet;

    if (status === undefined) {
      // No answer at all: offline, the server is down, or the request timed out. One toast however many requests fail.
      if (!quiet) {
        toast.error(NETWORK_MESSAGE, { key: 'network' });
        markReported(error);
      }
    } else if (status >= 500 && !quiet) {
      toast.error('The server had a problem. Please try again in a moment.', { key: 'server' });
      markReported(error);
    }

    // A 403 may mean an administrator just changed this person's access: look again, so the menu and the open
    // page catch up without waiting for a reload.
    if (status === 403 && store.getState().auth.token) {
      void import('./guards').then((guards) => guards.refreshAccessNow());
    }

    // A 401 on a signed-in session means the token is gone. A failed login is not that.
    const isLogin = String(error?.config?.url ?? '').endsWith('/auth/login');
    if (status === 401 && !isLogin && store.getState().auth.token) {
      toast.warning('You were signed out. Please sign in again.', { key: 'session' });
      markReported(error);
      store.dispatch(logout());
      unauthorizedHandler?.();
    }
    return Promise.reject(error);
  }
);
