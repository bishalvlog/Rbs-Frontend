import { http } from '@/api/client';
import type { BillDto, BillSummaryDto, DiscountDto, InvoiceDto, OrderDto, OrderSummaryDto, Paged } from '@/api/types';
import type { OverrideHeaders } from '@/shared/lib/override';

export type SplitMode = 'Single' | 'Equal' | 'ByItem';

export interface DiscountRequest {
  scope: 'Bill' | 'Items';
  discountId?: number | null;
  couponCode?: string | null;
  discountType?: 'Percentage' | 'FlatAmount' | null;
  value?: number | null;
  billItemIds?: number[] | null;
  redeemPoints: number;
  rowVersion: string;
}

export interface BillFilter {
  from?: string;
  to?: string;
  status?: string;
  search?: string;
  page: number;
  pageSize: number;
}

export const billingApi = {
  awaiting: () => http.get<OrderSummaryDto[]>('/orders', { params: { status: 'Open' } }),
  unpaid: () => http.get<Paged<BillSummaryDto>>('/bills', { params: { status: 'Unpaid', page: 1, pageSize: 50 } }),
  partlyPaid: () =>
    http.get<Paged<BillSummaryDto>>('/bills', { params: { status: 'PartiallyPaid', page: 1, pageSize: 50 } }),
  order: (id: number) => http.get<OrderDto>(`/orders/${id}`),
  generate: (
    orderId: number,
    body: {
      mode: SplitMode;
      ways?: number | null;
      groups?: { orderItemId: number; quantity: number }[][] | null;
      rowVersion: string;
    },
  ) => http.post<BillDto[]>(`/orders/${orderId}/bills`, body),
  get: (id: number) => http.get<BillDto>(`/bills/${id}`),
  list: (f: BillFilter) => http.get<Paged<BillSummaryDto>>('/bills', { params: f }),
  discount: (id: number, body: DiscountRequest, headers?: OverrideHeaders) =>
    http.post<BillDto>(`/bills/${id}/discount`, body, { headers }),
  discounts: () => http.get<DiscountDto[]>('/discounts', { params: { activeOnly: true } }),
  setCustomer: (
    id: number,
    body: { customerId?: number | null; buyerName?: string | null; buyerPan?: string | null },
  ) => http.put<BillDto>(`/bills/${id}/customer`, body),
  void: (id: number, reason: string, headers?: OverrideHeaders) =>
    http.post<BillDto>(`/bills/${id}/void`, { reason }, { headers }),
  print: (id: number, headers?: OverrideHeaders) =>
    http.get<InvoiceDto>(`/bills/${id}/print`, { params: { format: 'json' }, headers }),
  email: (id: number, to: string) => http.post<void>(`/bills/${id}/email`, { to }),
  sms: (id: number, phone: string) => http.post<void>(`/bills/${id}/sms`, { phone }),
};
