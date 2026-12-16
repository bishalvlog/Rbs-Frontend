import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { REFERENCE_STALE_MS } from '@/api/polling';
import { toProblem } from '@/api/problem';
import { qk } from '@/api/queryKeys';
import { useAuthStore } from '@/stores/authStore';
import { settingsApi, type LayoutSettingsDto } from './api';

/** The saved layout, or the defaults with `fallback` set when it could not be loaded. */
export type LayoutState = LayoutSettingsDto & { fallback?: boolean };

export const EMPTY_LAYOUT: LayoutState = { nav: [], reports: [] };

/**
 * Loads the layout; any failure (404 before the endpoint is deployed, offline, server error) falls back to the app
 * defaults so the sidebar never breaks. Not retried: a missing endpoint should not delay the navigation.
 */
export async function loadLayout(): Promise<LayoutState> {
  try {
    const data = await settingsApi.layout();
    return { nav: Array.isArray(data?.nav) ? data.nav : [], reports: Array.isArray(data?.reports) ? data.reports : [] };
  } catch {
    return { ...EMPTY_LAYOUT, fallback: true };
  }
}

/** The layout is saved per outlet on the server, so the cache is per outlet: switching outlet loads its own layout. */
const layoutKey = (outletId: number | null) => [...qk.layoutSettings, outletId] as const;

/** Navigation and report-list layout for every signed-in user; saving it here refreshes the cache at once. */
export function useLayoutSettings() {
  const signedIn = useAuthStore((s) => !!s.user);
  const outletId = useAuthStore((s) => s.outletId);
  return useQuery({
    queryKey: layoutKey(outletId),
    queryFn: loadLayout,
    staleTime: REFERENCE_STALE_MS,
    retry: false,
    enabled: signedIn,
  });
}

/** Whether a save failed because the server does not have the layout endpoint yet. */
export const layoutUnavailable = (error: unknown) => {
  const p = toProblem(error);
  return p.status === 404 || p.status === 405 || p.status === 501;
};

/** Saves the whole layout and refreshes the sidebar and report list at once. */
export function useSaveLayout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: settingsApi.saveLayout,
    onSuccess: (saved) => {
      qc.setQueryData<LayoutState>(layoutKey(useAuthStore.getState().outletId), {
        nav: saved?.nav ?? [],
        reports: saved?.reports ?? [],
      });
      return qc.invalidateQueries({ queryKey: qk.layoutSettings });
    },
  });
}
