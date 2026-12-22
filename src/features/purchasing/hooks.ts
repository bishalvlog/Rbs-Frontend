import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qk } from '@/api/queryKeys';
import type { PurchaseOrderStatus } from '@/api/types';
import { purchasingApi, type PurchaseOrderInput, type ReceiveInput, type SupplierInput } from './api';

export const useSuppliers = () => useQuery({ queryKey: qk.suppliers, queryFn: purchasingApi.suppliers });
export const usePurchaseOrders = (status?: PurchaseOrderStatus) =>
  useQuery({ queryKey: qk.purchaseOrders.list(status), queryFn: () => purchasingApi.orders(status) });
export const usePurchaseOrder = (id: number) =>
  useQuery({ queryKey: qk.purchaseOrders.detail(id), queryFn: () => purchasingApi.order(id), enabled: id > 0 });

export function useSaveSupplier() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: SupplierInput }) => purchasingApi.saveSupplier(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.suppliers }),
  });
}

function usePoMutation<V>(fn: (v: V) => ReturnType<typeof purchasingApi.order>, alsoStock = false) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (po) => {
      qc.setQueryData(qk.purchaseOrders.detail(po.purchaseOrderId), po);
      void qc.invalidateQueries({ queryKey: qk.purchaseOrders.all });
      if (alsoStock) void qc.invalidateQueries({ queryKey: qk.inventory.all });
    },
  });
}

export const useSavePurchaseOrder = () =>
  usePoMutation(({ id, body }: { id?: number; body: PurchaseOrderInput }) => purchasingApi.saveOrder(id, body));
export const usePoAction = () =>
  usePoMutation(({ id, action }: { id: number; action: 'place' | 'cancel' | 'close' }) =>
    purchasingApi.action(id, action),
  );
export const useReceiveGoods = () =>
  usePoMutation(({ id, body }: { id: number; body: ReceiveInput }) => purchasingApi.receive(id, body), true);

/** Raw materials to pick on purchase-order lines. */
export const useStockList = () =>
  useQuery({ queryKey: qk.inventory.items({ for: 'purchasing' }), queryFn: purchasingApi.stockItems });
