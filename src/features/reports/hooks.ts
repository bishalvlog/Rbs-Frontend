import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { qk } from '@/api/queryKeys';
import { reportsApi, type ReportParams } from './api';

export const useReportCatalog = () =>
  useQuery({ queryKey: qk.reports.catalog, queryFn: reportsApi.catalog, staleTime: Infinity });

/** Reports refresh after a minute (design: query rules). */
export const useReport = (key: string, p: ReportParams, enabled: boolean) =>
  useQuery({
    queryKey: qk.reports.run(key, { ...p }),
    queryFn: () => reportsApi.run(key, p),
    staleTime: 60_000,
    enabled,
    placeholderData: keepPreviousData,
  });
