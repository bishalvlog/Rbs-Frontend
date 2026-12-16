import { useQuery } from '@tanstack/react-query';
import { get, set } from 'idb-keyval';
import { http } from '@/api/client';
import { isProblem } from '@/api/problem';
import { qk } from '@/api/queryKeys';
import type { OutletSettingsDto } from '@/api/types';
import { useAuthStore } from '@/stores/authStore';

/** Outlet settings (VAT and service-charge rates, KOT ageing thresholds); cached 10 minutes and kept offline. */
/** The offline copy is kept per outlet, so a terminal switched to another outlet never shows the old outlet's rates. */
export const settingsCacheKey = (outletId: number | null | undefined) => `rbs-settings-cache:${outletId ?? 'none'}`;

export function useOutletSettings() {
  const signedIn = useAuthStore((s) => !!s.user);
  return useQuery({
    queryKey: qk.settings,
    enabled: signedIn,
    // kept at 10 minutes (not the 30-minute reference time): the POS previews totals with these VAT and service rates
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { outletId, user } = useAuthStore.getState();
      const cacheKey = settingsCacheKey(outletId ?? user?.outletId);
      try {
        const s = await http.get<OutletSettingsDto>('/settings/outlet');
        void set(cacheKey, s);
        return s;
      } catch (e) {
        const cached = await get<OutletSettingsDto>(cacheKey);
        if (cached && isProblem(e) && e.network) return cached;
        throw e;
      }
    },
  });
}
