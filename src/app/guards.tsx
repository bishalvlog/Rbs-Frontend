import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { homePath } from '@/features/auth';
import { useCurrentShift } from '@/features/shifts';
import { ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { safeNext } from '@/shared/lib/redirect';
import { useAuthStore } from '@/stores/authStore';

/** "/" for roles whose home is elsewhere (cashier, waiter, kitchen, storekeeper). */
export function HomeRedirect({ children }: { children: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  if (!user) return <Navigate to="/login" replace />;
  const home = homePath(user);
  return home === '/' ? <>{children}</> : <Navigate to={home} replace />;
}

/** Sends signed-in users away from the login page. */
export function GuestOnly() {
  const user = useAuthStore((s) => s.user);
  const location = useLocation();
  const next = safeNext(new URLSearchParams(location.search).get('next'));
  if (user && !user.mustChangePassword) return <Navigate to={next ?? homePath(user)} replace />;
  return <Outlet />;
}

/** Payment screens need the cashier's open shift (FR-STF-02); otherwise go to /shifts and come back. */
export function RequireShift() {
  const shift = useCurrentShift();
  const location = useLocation();
  if (shift.isLoading) return <LoadingState />;
  if (shift.error) return <ErrorState problem={shift.error} onRetry={() => void shift.refetch()} />;
  if (!shift.data)
    return <Navigate to={`/shifts?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  return <Outlet />;
}

/** Users who must change their password stay on /profile until they do. */
export function RequirePasswordChanged() {
  const mustChange = useAuthStore((s) => s.user?.mustChangePassword);
  const location = useLocation();
  if (mustChange && location.pathname !== '/profile') return <Navigate to="/profile?mustChange=1" replace />;
  return <Outlet />;
}
