import { http } from '@/api/client';
import type { BillDto, MenuCategoryDto, OrderDto, OrderSummaryDto, OrderType } from '@/api/types';
import type { OverrideHeaders } from '@/shared/lib/override';

export interface AddLine {
  menuItemId: number;
  quantity: number;
  specialInstructions?: string | null;
  clientLineId: string;
  /** Chosen add-ons (modifier ids from the item's modifier groups). */
  modifierIds: number[];
}

export const ordersApi = {
  get: (id: number) => http.get<OrderDto>(`/orders/${id}`),
  list: (params: { status?: string; type?: string }) => http.get<OrderSummaryDto[]>('/orders', { params }),
  open: (body: {
    orderType: OrderType;
    guestCount: number;
    customerId?: number | null;
    notes?: string | null;
    clientId: string;
  }) => http.post<OrderDto>('/orders', body),
  update: (
    id: number,
    body: { guestCount: number; customerId?: number | null; notes?: string | null; rowVersion: string },
  ) => http.put<OrderDto>(`/orders/${id}`, body),
  addItems: (id: number, items: AddLine[]) => http.post<OrderDto>(`/orders/${id}/items`, { items }),
  sendKot: (id: number) => http.post<OrderDto>(`/orders/${id}/kot`),
  voidItem: (id: number, itemId: number, reason: string | null, headers?: OverrideHeaders) =>
    http.delete<OrderDto>(`/orders/${id}/items/${itemId}`, { data: { reason }, headers }),
  requestBill: (id: number) => http.post<OrderDto>(`/orders/${id}/request-bill`),
  cancel: (id: number, reason: string) => http.post<void>(`/orders/${id}/cancel`, { reason }),
  generateBill: (id: number, rowVersion: string) =>
    http.post<BillDto[]>(`/orders/${id}/bills`, { mode: 'Single', rowVersion }),
  menu: () => http.get<MenuCategoryDto[]>('/menu/categories'),
  setAvailability: (menuItemId: number, isAvailable: boolean) =>
    http.patch<void>(`/menu/items/${menuItemId}/availability`, { isAvailable }),
};
