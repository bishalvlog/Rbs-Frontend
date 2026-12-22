import { api, http } from '@/api/client';
import type { PaymentMethod, ShiftDto, ShiftReportDto } from '@/api/types';

export const shiftsApi = {
  /** The signed-in user's open shift, or null (204). */
  current: async () => {
    const res = await api.get<ShiftDto | ''>('/shifts/current');
    return res.status === 204 || !res.data ? null : res.data;
  },
  list: (from: string, to: string) => http.get<ShiftDto[]>('/shifts', { params: { from, to } }),
  open: (openingCash: number) => http.post<ShiftDto>('/shifts/open', { openingCash }),
  close: (id: number, counted: { method: PaymentMethod; amount: number }[]) =>
    http.post<ShiftReportDto>(`/shifts/${id}/close`, { counted }),
  report: (id: number, type: 'X' | 'Z') => http.get<ShiftReportDto>(`/shifts/${id}/report`, { params: { type } }),
};
