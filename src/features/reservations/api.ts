import { http } from '@/api/client';
import type { OrderDto, PaymentMethod, ReservationDto, TableDto } from '@/api/types';

export interface ReservationInput {
  customerId: number;
  tableId: number | null;
  reservedFor: string;
  partySize: number;
  notes: string | null;
  advanceAmount: number;
  depositMethod: PaymentMethod | null;
  depositReference: string | null;
}

export const reservationsApi = {
  day: (date: string) => http.get<ReservationDto[]>('/reservations', { params: { date } }),
  tables: () => http.get<TableDto[]>('/tables'),
  create: (body: ReservationInput) => http.post<ReservationDto>('/reservations', body),
  update: (id: number, body: ReservationInput) => http.put<ReservationDto>(`/reservations/${id}`, body),
  cancel: (id: number, refundDeposit: boolean) =>
    http.delete<void>(`/reservations/${id}`, { params: { refundDeposit } }),
  seat: (r: ReservationDto) =>
    http.post<OrderDto>('/orders', {
      orderType: 'DineIn',
      tableId: r.tableId,
      guestCount: r.partySize,
      customerId: r.customerId,
      reservationId: r.reservationId,
    }),
};
