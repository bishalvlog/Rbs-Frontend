import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuthStore } from '@/stores/authStore';
import { ForbiddenPage } from './StatusPages';

export const usePerm = (perm?: string) => useAuthStore((s) => !perm || s.permissions.includes(perm));

export const useAnyPerm = (perms: string[]) => useAuthStore((s) => perms.some((p) => s.permissions.includes(p)));

/** Renders children only when the user has the permission (FR-AUTH-03). The API re-checks every call. */
export function Can({ perm, children, fallback = null }: { perm: string; children: ReactNode; fallback?: ReactNode }) {
  return usePerm(perm) ? <>{children}</> : <>{fallback}</>;
}

/** Route guard: sends signed-out users to /login?next=… and shows 403 when the permission is missing. */
export function ProtectedRoute({ perm }: { perm?: string }) {
  const user = useAuthStore((s) => s.user);
  const allowed = usePerm(perm);
  const location = useLocation();
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  if (!allowed) return <ForbiddenPage />;
  return <Outlet />;
}
