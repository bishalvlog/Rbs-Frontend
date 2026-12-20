import { http } from '@/api/client';
import type { OrderDto, TableDto, TableStatus } from '@/api/types';

export const tablesApi = {
  list: () => http.get<TableDto[]>('/tables'),
  setStatus: (id: number, status: TableStatus) => http.patch<void>(`/tables/${id}/status`, { status }),
  openOrder: (body: { tableId: number; guestCount: number; reservationId?: number | null; clientId: string }) =>
    http.post<OrderDto>('/orders', { orderType: 'DineIn', ...body }),
  transfer: (orderId: number, tableId: number) => http.post<OrderDto>(`/orders/${orderId}/transfer`, { tableId }),
  merge: (targetOrderId: number, sourceOrderId: number) =>
    http.post<OrderDto>(`/orders/${targetOrderId}/merge`, { sourceOrderId }),
};
