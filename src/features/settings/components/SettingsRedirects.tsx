import { Navigate, useLocation } from 'react-router';
import { ForbiddenPage } from '@/shared/components/StatusPages';
import { useAuthStore } from '@/stores/authStore';
import { adminRedirectTarget, settingsHome } from '../sections';

/** /settings opens the first section the user may open. */
export function SettingsIndexRedirect() {
  const perms = useAuthStore((s) => s.permissions);
  const home = settingsHome(perms);
  return home ? <Navigate to={home} replace /> : <ForbiddenPage />;
}

/** Old /admin/* bookmarks land on the matching settings section (its own guard still applies). */
export function AdminRedirect() {
  const { pathname, search, hash } = useLocation();
  return <Navigate to={adminRedirectTarget(pathname, search, hash)} replace />;
}
