/**
 * Error tracking. Every reported error goes to the backend error log (POST /client-errors, docs/specs/error-logging.md),
 * which answers with a reference such as ERR-7K3QX9 that the user can quote. Sentry stays optional: it is loaded only
 * when VITE_SENTRY_DSN is set, so outlets without it pay nothing in bundle size or network.
 */
import { useAuthStore } from '@/stores/authStore';

type SentryModule = typeof import('@sentry/react');

let sentry: SentryModule | null = null;

export async function initMonitoring(dsn: string | undefined = import.meta.env.VITE_SENTRY_DSN): Promise<boolean> {
  flushQueuedReports();
  if (typeof window !== 'undefined') window.addEventListener('online', flushQueuedReports);
  if (!dsn) return false;
  const module = await import('@sentry/react');
  module.init({
    dsn,
    environment: import.meta.env.MODE,
    // Bills carry customer names, phones and PANs: send errors only, never user info, cookies, headers or bodies.
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [] },
  });
  sentry = module;
  return true;
}

/** A failed API call as the browser saw it. Status 0 means a network error or timeout. */
export interface FailedCall {
  method: string;
  endpoint: string;
  status: number;
  correlationId?: string;
  durationMs?: number;
}

export interface ClientErrorReport {
  kind: 'PageCrash' | 'ApiCall' | 'Script';
  message: string;
  errorName?: string;
  stack?: string;
  pageUrl: string;
  userMessage?: string;
  api?: FailedCall;
  appVersion?: string;
  occurredAt: string;
}

const ENDPOINT = `${import.meta.env.VITE_API_URL ?? ''}/api/v1/client-errors`;
const QUEUE_KEY = 'rbs.clientErrors';
/** Reports kept while offline (E8): the newest 20. */
export const MAX_QUEUED = 20;
/** Never more than this many reports a minute from one tab, below the server's own limit (AC19). */
export const MAX_PER_MINUTE = 10;
/** The server takes at most 16 KB; long stacks are cut so a report always fits. */
const MAX_FIELD = 4000;

let sent: number[] = [];

const cut = (s: string | undefined, max = MAX_FIELD) => (s && s.length > max ? `${s.slice(0, max)}…` : s);
const pageUrl = () => (typeof window === 'undefined' ? '' : window.location.pathname + window.location.search);

/** Turns any thrown value into a report of the given kind. */
export function buildReport(
  error: unknown,
  kind: ClientErrorReport['kind'],
  extra: Partial<ClientErrorReport> = {},
): ClientErrorReport {
  const e = error instanceof Error ? error : null;
  const message =
    e?.message ||
    (typeof error === 'string'
      ? error
      : typeof error === 'object' && error && 'title' in error
        ? String((error as { title: unknown }).title)
        : 'Unexpected error');
  return {
    kind,
    message: cut(message, 2000) ?? 'Unexpected error',
    errorName: e?.name,
    stack: cut(e?.stack),
    pageUrl: pageUrl(),
    appVersion: import.meta.env.VITE_APP_VERSION ?? import.meta.env.MODE,
    occurredAt: new Date().toISOString(),
    ...extra,
  };
}

/**
 * Sends a report to the backend error log and resolves with its reference, or undefined when it could not be sent
 * (offline: it is kept and sent later; too many: dropped). Never throws.
 */
export async function sendReport(report: ClientErrorReport): Promise<string | undefined> {
  try {
    const now = Date.now();
    sent = sent.filter((t) => now - t < 60_000);
    if (sent.length >= MAX_PER_MINUTE) return undefined;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      queue(report);
      return undefined;
    }
    sent.push(now);
    const token = useAuthStore.getState().accessToken;
    const url = typeof window === 'undefined' ? ENDPOINT : new URL(ENDPOINT, window.location.origin).toString();
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(report),
      credentials: 'include',
      keepalive: true,
    });
    if (!res.ok) return undefined;
    const body = (await res.json()) as { referenceId?: string };
    return body.referenceId;
  } catch {
    // the server could not be reached: keep it for later
    queue(report);
    return undefined;
  }
}

function queue(report: ClientErrorReport) {
  try {
    const items = [...readQueue(), report].slice(-MAX_QUEUED);
    localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
  } catch {
    // storage full or blocked: drop it
  }
}

function readQueue(): ClientErrorReport[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as ClientErrorReport[]) : [];
  } catch {
    return [];
  }
}

/** Sends the reports kept while offline; each keeps its original time. */
export function flushQueuedReports() {
  const items = readQueue();
  if (items.length === 0 || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
  try {
    localStorage.removeItem(QUEUE_KEY);
  } catch {
    return;
  }
  for (const item of items) void sendReport(item);
}

/** Queued reports, for tests and diagnostics. */
export const queuedReports = readQueue;

/**
 * Reports an unexpected error: to Sentry when it is set up (with the API correlation id as a tag) and, unless
 * `server` is false, to the backend error log. Resolves with the backend reference when there is one.
 */
export function reportError(
  error: unknown,
  context: { correlationId?: string; status?: number; kind?: ClientErrorReport['kind']; server?: boolean } = {},
): Promise<string | undefined> {
  if (sentry) {
    const s = sentry;
    s.withScope((scope) => {
      if (context.correlationId) scope.setTag('correlation_id', context.correlationId);
      if (context.status) scope.setTag('http_status', String(context.status));
      s.captureException(
        error instanceof Error ? error : new Error(typeof error === 'string' ? error : 'Unexpected error'),
      );
    });
  }
  if (context.server === false) return Promise.resolve(undefined);
  return sendReport(buildReport(error, context.kind ?? 'Script'));
}

/** Reports a failed API call (network error, timeout or 5xx) once; the backend merges it with its own row (E7). */
export function reportFailedCall(call: FailedCall, message: string): Promise<string | undefined> {
  return sendReport(buildReport(message, 'ApiCall', { api: call, userMessage: undefined }));
}

/** Test hooks: a fake Sentry module, and clearing the per-minute counter. */
export function setMonitoringModule(module: SentryModule | null) {
  sentry = module;
}
export function resetReportLimit() {
  sent = [];
}
