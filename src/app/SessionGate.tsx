import { useCalendarSync } from '@/shared/hooks/useCalendarSync';
import { Outlet } from 'react-router';
import { useSessionBootstrap } from '@/features/auth';
import { LoadingState } from '@/shared/components/StatusPages';
import { useOnlineStatus } from '@/shared/hooks';
import { useAuthStore } from '@/stores/authStore';

/** Root route: restores the session from the refresh cookie before any guarded route decides where to go. */
export function SessionGate() {
  useSessionBootstrap();
  useOnlineStatus();
  useCalendarSync();
  const ready = useAuthStore((s) => s.ready);
  if (!ready) {
    return (
      <main className="mx-auto mt-24 max-w-md p-6" aria-busy>
        <LoadingState rows={3} />
      </main>
    );
  }
  return <Outlet />;
}
