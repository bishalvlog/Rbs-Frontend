import { AlertTriangle, Inbox, Lock, SearchX } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { reportError } from '@/shared/lib/monitoring';
import { toProblem } from '@/api/problem';
import { Button } from './ui/button';
import { Skeleton } from './ui/misc';

function Centered({ icon, title, children }: { icon: ReactNode; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center" role="status">
      <div className="bg-primary-tint text-primary grid size-12 place-items-center rounded-full">{icon}</div>
      <h2 className="text-lg font-semibold">{title}</h2>
      {children && <div className="text-muted max-w-md text-sm">{children}</div>}
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Centered icon={<Inbox className="size-6" />} title={title}>
      {children}
      {action && <div className="mt-4">{action}</div>}
    </Centered>
  );
}

export function ErrorState({ problem: error, onRetry }: { problem?: unknown; onRetry?: () => void }) {
  const { t } = useTranslation();
  const problem = error ? toProblem(error) : null;
  return (
    <Centered icon={<AlertTriangle className="size-6" />} title={problem?.title ?? t('Something went wrong')}>
      {problem?.detail && <p>{problem.detail}</p>}
      {problem?.referenceId ? (
        <p className="mt-1 text-xs">
          {t('Reference')}: {problem.referenceId}
        </p>
      ) : (
        problem?.correlationId && (
          <p className="mt-1 text-xs">
            {t('Support reference')}: {problem.correlationId}
          </p>
        )
      )}
      {onRetry && (
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          {t('Try again')}
        </Button>
      )}
    </Centered>
  );
}

export function LoadingState({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2 p-4" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </div>
  );
}

export function ForbiddenPage() {
  const { t } = useTranslation();
  return (
    <Centered icon={<Lock className="size-6" />} title={t("You don't have permission")}>
      <p>{t('Ask a manager or admin if you need access to this page.')}</p>
      <Button asChild variant="secondary" className="mt-4">
        <Link to="/">{t('Go to my home screen')}</Link>
      </Button>
    </Centered>
  );
}

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <Centered icon={<SearchX className="size-6" />} title={t('Page not found')}>
      <Button asChild variant="secondary" className="mt-4">
        <Link to="/">{t('Go to my home screen')}</Link>
      </Button>
    </Centered>
  );
}

// one report per crash, even when the page renders again (or React runs the effect twice in development)
const reportedCrashes = new WeakMap<object, Promise<string | undefined>>();
function reportCrashOnce(error: unknown): Promise<string | undefined> {
  if (typeof error !== 'object' || error === null) return reportError(error, { kind: 'PageCrash' });
  let pending = reportedCrashes.get(error);
  if (!pending) {
    pending = reportError(error, { kind: 'PageCrash' });
    reportedCrashes.set(error, pending);
  }
  return pending;
}

/**
 * Root error boundary for the router: an unexpected render or loader error lands here instead of a blank screen. The crash
 * is reported once to the error log, and the reference it gets is shown so the user can quote it (F3).
 */
export function RouteErrorPage() {
  const { t } = useTranslation();
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  const [reference, setReference] = useState<string>();
  useEffect(() => {
    if (notFound) return;
    let live = true;
    void reportCrashOnce(error).then((ref) => {
      if (live) setReference(ref);
    });
    return () => {
      live = false;
    };
  }, [error, notFound]);
  if (notFound) return <NotFoundPage />;
  return (
    <div role="alert">
      <Centered icon={<AlertTriangle className="size-6" />} title={t('Something went wrong')}>
        <p>{t('The screen could not be shown. Reload to try again; your saved work is not lost.')}</p>
        {reference && (
          <p className="mt-1 text-xs">
            {t('Reference')}: {reference}
          </p>
        )}
        <div className="mt-4 flex justify-center gap-2">
          <Button onClick={() => window.location.reload()}>{t('Reload')}</Button>
          <Button asChild variant="secondary">
            <Link to="/" reloadDocument>
              {t('Go to my home screen')}
            </Link>
          </Button>
        </div>
      </Centered>
    </div>
  );
}
