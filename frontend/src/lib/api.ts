import axios from 'axios';
import { store } from '@/store';
import { logout } from '@/store/authSlice';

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
    // A 401 on a signed-in session means the token is gone. A failed login is not that.
    const isLogin = String(error?.config?.url ?? '').endsWith('/auth/login');
    if (error?.response?.status === 401 && !isLogin && store.getState().auth.token) {
      store.dispatch(logout());
      unauthorizedHandler?.();
    }
    return Promise.reject(error);
  }
);
