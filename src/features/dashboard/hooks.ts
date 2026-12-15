import { useQuery } from '@tanstack/react-query';
import { qk } from '@/api/queryKeys';
import { dashboardApi } from './api';

/** Tiles refresh every minute (FR-RPT-01). */
export const useDashboard = (date: string) =>
  useQuery({ queryKey: qk.dashboard(date), queryFn: () => dashboardApi.summary(date), refetchInterval: 60_000, staleTime: 60_000 });
