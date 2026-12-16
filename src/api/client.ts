import axios, { type AxiosRequestConfig, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/stores/authStore';
import { toProblem } from './problem';
import type { LoginResponse } from './types';

const baseURL = `${import.meta.env.VITE_API_URL ?? ''}/api/v1`;

/** The app's API client: attaches the access token and outlet, refreshes once on 401, rejects with Problem Details. */
export const api = axios.create({ baseURL, withCredentials: true });

/**
 * Gap C5: the refresh call uses its own instance with no interceptors, so a failing refresh can never
 * trigger another refresh, and every request that got a 401 meanwhile waits for the same single refresh.
 */
export const refreshClient = axios.create({ baseURL, withCredentials: true });

let refreshing: Promise<LoginResponse> | null = null;

/** Exchanges the httpOnly refresh cookie for a new access token. Concurrent callers share one request. */
export function refreshSession(): Promise<LoginResponse> {
  const call = () => refreshClient.post<LoginResponse>('/auth/refresh');
  // the DOM typings return a union for an async lock callback; the lock resolves with the callback's response
  const locked = async (): Promise<AxiosResponse<LoginResponse>> =>
    await navigator.locks.request('rbs-auth-refresh', call);
  // Tabs share one refresh cookie, and each refresh replaces it. The Web Lock makes tabs take turns, so a waiting tab
  // sends the cookie the previous tab just received instead of the one it replaced.
  refreshing ??= (typeof navigator !== 'undefined' && navigator.locks ? locked() : call())
    .then((r) => {
      useAuthStore.getState().setAccessToken(r.data.accessToken, r.data.expiresAt);
      return r.data;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

api.interceptors.request.use((config) => {
  const { accessToken, outletId } = useAuthStore.getState();
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  const outlet = outletId ?? import.meta.env.VITE_DEFAULT_OUTLET_ID;
  // a request may name its own outlet (an offline action replayed for the outlet it was queued in); keep it
  if (outlet && !config.headers.has('X-Outlet-Id')) config.headers['X-Outlet-Id'] = String(outlet);
  return config;
});

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config as RetriableConfig | undefined;
    // A 401 from these means wrong credentials or PIN, not an expired session, so never refresh and retry them.
    const isAuthCall = ['/auth/login', '/auth/pin-login', '/auth/verify-pin'].some((p) => original?.url?.startsWith(p));
    if (
      error.response?.status === 401 &&
      original &&
      !original._retry &&
      !isAuthCall &&
      useAuthStore.getState().accessToken
    ) {
      original._retry = true;
      try {
        await refreshSession();
        return api(original);
      } catch (refreshError) {
        // only a refused refresh ends the session; a network failure leaves it for the next attempt
        if (toProblem(refreshError).network) return Promise.reject(toProblem(refreshError));
        useAuthStore.getState().logout('expired');
      }
    }
    return Promise.reject(toProblem(error));
  },
);

/** Small typed helpers so feature api.ts files stay one-liners. */
export const http = {
  get: <T>(url: string, config?: AxiosRequestConfig) => api.get<T>(url, config).then((r) => r.data),
  post: <T>(url: string, body?: unknown, config?: AxiosRequestConfig) =>
    api.post<T>(url, body, config).then((r) => r.data),
  put: <T>(url: string, body?: unknown, config?: AxiosRequestConfig) =>
    api.put<T>(url, body, config).then((r) => r.data),
  patch: <T>(url: string, body?: unknown, config?: AxiosRequestConfig) =>
    api.patch<T>(url, body, config).then((r) => r.data),
  delete: <T>(url: string, config?: AxiosRequestConfig) => api.delete<T>(url, config).then((r) => r.data),
};

/** Downloads a file response (PDF, Excel) and saves it in the browser. */
export async function download(url: string, params?: Record<string, unknown>, fallbackName = 'download') {
  const res = await api.get<Blob>(url, { params, responseType: 'blob' });
  const disposition = String(res.headers['content-disposition'] ?? '');
  const name = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition)?.[1] ?? fallbackName;
  const href = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = href;
  a.download = decodeURIComponent(name);
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
