import { Toaster as Sonner, toast } from 'sonner';
import i18n from '@/i18n';
import { isProblem, toProblem, type Problem } from '@/api/problem';
import { reportError } from '@/shared/lib/monitoring';

/**
 * Shows an RFC 7807 Problem Details response as a toast, following the design's error rules:
 * 400 validation, 401 sign-in, 403 permission, 409 concurrency, 422 business rule, 5xx with the correlation id.
 */
export function showProblem(error: unknown, fallback?: string) {
  const p: Problem = isProblem(error) ? error : toProblem(error);
  if (p.cancelled) return;
  const t = i18n.t.bind(i18n);
  if (p.network) {
    const check = t('Check the network and try again.');
    toast.error(t('No connection to the server'), {
      description: p.referenceId ? `${check} ${t('Reference')}: ${p.referenceId}` : check,
    });
    return;
  }
  switch (p.status) {
    case 400: {
      const first = Object.values(p.errors ?? {})[0]?.[0];
      toast.error(p.title === 'One or more validation errors occurred.' ? t('Please check the form') : p.title, {
        description: first ?? p.detail,
      });
      return;
    }
    case 403:
      toast.error(t("You don't have permission"), { description: p.detail ?? p.permission });
      return;
    case 409:
      toast.warning(t('This record was changed by someone else'), {
        description: t('It has been reloaded. Please check and try again.'),
      });
      return;
    case 423:
      toast.error(p.title, { description: p.detail });
      return;
    default:
      if (p.status >= 500) {
        // the API client already put the failure in the error log; this only feeds Sentry when it is set up
        void reportError(error, { correlationId: p.correlationId, status: p.status, server: false });
        toast.error(fallback ?? t('Server error, please retry'), {
          description: p.referenceId
            ? `${t('Reference')}: ${p.referenceId}`
            : p.correlationId
              ? `${t('Support reference')}: ${p.correlationId}`
              : p.detail,
        });
        return;
      }
      toast.error(p.detail ?? p.title ?? fallback);
  }
}

export const notify = {
  success: (message: string, description?: string) => toast.success(message, { description }),
  info: (message: string, description?: string) => toast.info(message, { description }),
  warning: (message: string, description?: string) => toast.warning(message, { description }),
};

export function Toaster() {
  // Expanded: stacked toasts stay fully legible instead of fading behind the newest one.
  return (
    <Sonner position="top-right" richColors closeButton expand visibleToasts={3} toastOptions={{ duration: 5000 }} />
  );
}
