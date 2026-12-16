import axios, { type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/stores/authStore';
import { reportFailedCall } from '@/shared/lib/monitoring';
import { toProblem, type Problem } from './problem';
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
  refreshing ??= refreshClient
    .post<LoginResponse>('/auth/refresh')
    .then((r) => {
      useAuthStore.getState().setAccessToken(r.data.accessToken, r.data.expiresAt);
      return r.data;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

type TimedConfig = InternalAxiosRequestConfig & { _startedAt?: number };

api.interceptors.request.use((config) => {
  (config as TimedConfig)._startedAt = Date.now();
  const { accessToken, outletId } = useAuthStore.getState();
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  const outlet = outletId ?? import.meta.env.VITE_DEFAULT_OUTLET_ID;
  if (outlet) config.headers['X-Outlet-Id'] = String(outlet);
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
      } catch {
        useAuthStore.getState().logout('expired');
      }
    }
    const problem = toProblem(error);
    if (original && (problem.network || problem.status >= 500)) await reportCall(original, problem, error);
    return Promise.reject(problem);
  },
);

/**
 * F2: a network error, timeout or 5xx is reported to the error log once per call. A 5xx already has the API's row and
 * reference (the report only adds the page); a network failure gets its reference from the report, if it arrives soon.
 */
async function reportCall(config: TimedConfig, problem: Problem, error: unknown) {
  const headers = (error as { response?: { headers?: Record<string, string> } }).response?.headers;
  const report = reportFailedCall(
    {
      method: (config.method ?? 'get').toUpperCase(),
      endpoint: `/api/v1${config.url?.startsWith('/') ? '' : '/'}${config.url ?? ''}`,
      status: problem.network ? 0 : problem.status,
      correlationId: problem.correlationId ?? headers?.['x-correlation-id'],
      durationMs: config._startedAt ? Date.now() - config._startedAt : undefined,
    },
    problem.network
      ? `Network error: ${problem.detail ?? problem.title}`
      : `Request failed with status ${problem.status}: ${problem.title}`,
  );
  if (problem.referenceId) return;
  const reference = await Promise.race([report, new Promise<undefined>((r) => setTimeout(r, 2000))]);
  if (reference) problem.referenceId = reference;
}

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
