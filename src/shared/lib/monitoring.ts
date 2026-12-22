/**
 * Error tracking (frontend design: "Sentry, or the outlet's choice, with the API's correlation ID attached").
 * Sentry is loaded only when VITE_SENTRY_DSN is set, so outlets without it pay nothing in bundle size or network.
 */
type SentryModule = typeof import('@sentry/react');

let sentry: SentryModule | null = null;

export async function initMonitoring(dsn: string | undefined = import.meta.env.VITE_SENTRY_DSN): Promise<boolean> {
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

/** Reports an unexpected error. The API correlation id is attached as a tag so support can find the server log. */
export function reportError(error: unknown, context: { correlationId?: string; status?: number } = {}) {
  if (!sentry) return;
  const s = sentry;
  s.withScope((scope) => {
    if (context.correlationId) scope.setTag('correlation_id', context.correlationId);
    if (context.status) scope.setTag('http_status', String(context.status));
    s.captureException(
      error instanceof Error ? error : new Error(typeof error === 'string' ? error : 'Unexpected error'),
    );
  });
}

/** Test hook: lets unit tests install a fake Sentry module. */
export function setMonitoringModule(module: SentryModule | null) {
  sentry = module;
}
