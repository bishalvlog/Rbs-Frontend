import { Outlet } from 'react-router';
import { OfflineBanner } from '@/shared/components/OfflineBanner';

/** Dark, full-screen kitchen display (KDS); the page draws its own station bar and controls. */
export function KdsLayout() {
  return (
    <div className="bg-kds-screen text-kds-text relative flex h-dvh flex-col overflow-hidden" data-kds>
      <OfflineBanner />
      <main id="main" className="relative min-h-0 flex-1">
        <Outlet />
      </main>
    </div>
  );
}
