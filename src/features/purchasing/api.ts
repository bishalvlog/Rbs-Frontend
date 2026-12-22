import { http } from '@/api/client';
import type { InventoryItemDto, PurchaseOrderDto, PurchaseOrderStatus, SupplierDto } from '@/api/types';

export interface SupplierInput {
  name: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  panVatNo: string | null;
  address: string | null;
  isActive: boolean;
  allOutlets: boolean;
}

export interface PurchaseOrderInput {
  supplierId: number;
  orderDate: string;
  expectedDate: string | null;
  items: { inventoryItemId: number; quantity: number; unitCost: number }[];
  placeOrder: boolean;
}

export interface ReceiveInput {
  lines: { poItemId: number; quantity: number; unitCost: number | null }[];
  supplierInvoiceNo: string | null;
  vatAmount: number | null;
}

export const purchasingApi = {
  suppliers: () => http.get<SupplierDto[]>('/suppliers'),
  saveSupplier: (id: number | undefined, body: SupplierInput) =>
    id ? http.put<SupplierDto>(`/suppliers/${id}`, body) : http.post<SupplierDto>('/suppliers', body),
  orders: (status?: PurchaseOrderStatus) => http.get<PurchaseOrderDto[]>('/purchase-orders', { params: { status } }),
  order: (id: number) => http.get<PurchaseOrderDto>(`/purchase-orders/${id}`),
  saveOrder: (id: number | undefined, body: PurchaseOrderInput) =>
    id
      ? http.put<PurchaseOrderDto>(`/purchase-orders/${id}`, body)
      : http.post<PurchaseOrderDto>('/purchase-orders', body),
  action: (id: number, action: 'place' | 'cancel' | 'close') =>
    http.post<PurchaseOrderDto>(`/purchase-orders/${id}/${action}`),
  receive: (id: number, body: ReceiveInput) => http.post<PurchaseOrderDto>(`/purchase-orders/${id}/receive`, body),
  stockItems: () => http.get<InventoryItemDto[]>('/inventory/items'),
};
