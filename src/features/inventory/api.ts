import { http } from '@/api/client';
import type { InventoryItemDto, Paged, StockTransactionDto, StockTxnType } from '@/api/types';

export interface InventoryItemInput {
  name: string;
  unit: string;
  reorderLevel: number;
  averageCost: number;
  openingStock: number | null;
  rowVersion: string | null;
}

export interface AdjustmentInput {
  inventoryItemId: number;
  type: StockTxnType;
  quantity: number;
  reason: string;
  rowVersion: string | null;
}

export interface TxnFilter {
  itemId?: number;
  type?: StockTxnType;
  from?: string;
  to?: string;
  page: number;
  pageSize: number;
}

export const inventoryApi = {
  items: (search: string, lowOnly: boolean) =>
    http.get<InventoryItemDto[]>('/inventory/items', { params: { search: search || undefined, lowOnly } }),
  save: (id: number | undefined, body: InventoryItemInput) =>
    id
      ? http.put<InventoryItemDto>(`/inventory/items/${id}`, body)
      : http.post<InventoryItemDto>('/inventory/items', body),
  adjust: (body: AdjustmentInput) => http.post<InventoryItemDto>('/stock/adjustments', body),
  transactions: (f: TxnFilter) => http.get<Paged<StockTransactionDto>>('/stock/transactions', { params: f }),
};
