import { http } from '@/api/client';
import type { DashboardSummaryDto } from '@/api/types';

export const dashboardApi = {
  summary: (date: string) => http.get<DashboardSummaryDto>('/dashboard/summary', { params: { date } }),
};
