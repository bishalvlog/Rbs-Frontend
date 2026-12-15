import { Outlet } from 'react-router';
import { OfflineBanner } from '@/shared/components/OfflineBanner';

/** Sign-in layout: no navigation; the login page draws its own split panel. */
export function AuthLayout() {
  return (
    <div className="min-h-dvh bg-canvas">
      <OfflineBanner />
      <Outlet />
    </div>
  );
}
