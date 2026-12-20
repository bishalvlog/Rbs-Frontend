import { useQuery } from '@tanstack/react-query';
import { qk } from '@/api/queryKeys';
import { todayIso } from '@/shared/lib/dates';
import { dashboardApi } from './api';

/** How often today's tiles refresh on their own; the page also has a Refresh button. */
export const DASHBOARD_REFRESH_MS = 5 * 60_000;

/**
 * Dashboard summary (FR-RPT-01). It is a heavy aggregate and no hub event covers it, so today's figures refresh every
 * 5 minutes (and on return to the tab once that old) instead of every minute. A past day does not change (only today's
 * bills can be voided; refunds are dated today), so it is fetched once and never polled.
 */
export function useDashboard(date: string, enabled = true) {
  const today = date === todayIso();
  return useQuery({
    queryKey: qk.dashboard(date),
    queryFn: () => dashboardApi.summary(date),
    staleTime: today ? DASHBOARD_REFRESH_MS : Infinity,
    refetchInterval: today ? DASHBOARD_REFRESH_MS : false,
    refetchOnWindowFocus: today,
    enabled,
  });
}
