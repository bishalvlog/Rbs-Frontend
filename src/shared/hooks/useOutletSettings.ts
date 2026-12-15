import { useQuery } from '@tanstack/react-query';
import { get, set } from 'idb-keyval';
import { http } from '@/api/client';
import { isProblem } from '@/api/problem';
import { qk } from '@/api/queryKeys';
import type { OutletSettingsDto } from '@/api/types';
import { useAuthStore } from '@/stores/authStore';

/** Outlet settings (VAT and service-charge rates, KOT ageing thresholds); cached 10 minutes and kept offline. */
export function useOutletSettings() {
  const signedIn = useAuthStore((s) => !!s.user);
  return useQuery({
    queryKey: qk.settings,
    enabled: signedIn,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      try {
        const s = await http.get<OutletSettingsDto>('/settings/outlet');
        void set('rbs-settings-cache', s);
        return s;
      } catch (e) {
        const cached = await get<OutletSettingsDto>('rbs-settings-cache');
        if (cached && isProblem(e) && e.network) return cached;
        throw e;
      }
    },
  });
}
