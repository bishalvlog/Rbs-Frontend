import { Outlet } from 'react-router';
import { OfflineBanner } from '@/shared/components/OfflineBanner';

/** Dark, full-screen kitchen display (KDS); the page draws its own station bar and controls. */
export function KdsLayout() {
  return (
    <div className="flex h-dvh flex-col bg-kds-screen text-kds-text" data-kds>
      <OfflineBanner />
      <main id="main" className="min-h-0 flex-1">
        <Outlet />
      </main>
    </div>
  );
}
