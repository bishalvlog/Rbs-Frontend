import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import i18n from '@/i18n';
import { qk } from '@/api/queryKeys';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { queuedCount, replay } from '@/shared/lib/offlineQueue';
import { useAuthStore } from '@/stores/authStore';
import { useOfflineStore } from '@/stores/offlineStore';

/** Tracks connectivity and replays the offline order queue when the connection returns (NFR-AVL-03). */
export function useOnlineStatus() {
  const online = useOfflineStore((s) => s.online);
  const signedIn = useAuthStore((s) => s.accessToken !== null);
  // a different user signing in may own the queued actions, so try again on every user change
  const userId = useAuthStore((s) => s.user?.userId);
  const qc = useQueryClient();

  useEffect(() => {
    const set = useOfflineStore.getState().setOnline;
    const up = () => set(true);
    const down = () => set(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    void queuedCount();
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);

  useEffect(() => {
    // replaying without a session would only collect 401s; wait until someone signs in again
    if (!online || !signedIn || userId == null) return;
    void (async () => {
      if ((await queuedCount()) === 0) return;
      const result = await replay();
      if (result.sent > 0) {
        notify.success(
          i18n.t('Offline orders synced'),
          i18n.t('{{count}} queued actions were sent.', { count: result.sent }),
        );
        await qc.invalidateQueries({ queryKey: qk.orders.all });
        await qc.invalidateQueries({ queryKey: qk.tables.all });
      }
      for (const d of result.dropped) showProblem(d.problem);
      if (result.heldForUserId != null) {
        notify.warning(
          i18n.t('Offline orders are waiting for another user'),
          i18n.t('They are sent when the user who queued them signs in again.'),
        );
      }
    })();
  }, [online, signedIn, userId, qc]);

  return online;
}
