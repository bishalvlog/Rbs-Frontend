import { download, http } from '@/api/client';
import type { ReportResult } from '@/api/types';

export interface ReportParams {
  from?: string;
  to?: string;
  month?: string;
}

export const reportsApi = {
  catalog: () => http.get<Record<string, string>>('/reports/catalog'),
  run: (key: string, p: ReportParams) => http.get<ReportResult>(`/reports/${key}`, { params: p }),
  export: (key: string, format: 'pdf' | 'xlsx', p: ReportParams) =>
    download(`/reports/${key}/export`, { ...p, format }, `${key}.${format}`),
};

/** How each report is filtered: the VAT registers by BS month (FR-RPT-03), current stock not at all, the rest by date range. */
export const reportFilter = (key: string): 'month' | 'none' | 'range' =>
  key === 'sales-vat-register' || key === 'purchase-vat-register'
    ? 'month'
    : key === 'stock-current'
      ? 'none'
      : 'range';
