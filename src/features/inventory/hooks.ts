import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qk } from '@/api/queryKeys';
import { inventoryApi, type AdjustmentInput, type InventoryItemInput, type TxnFilter } from './api';

export const useInventory = (search: string, lowOnly: boolean) =>
  useQuery({
    queryKey: qk.inventory.items({ search, lowOnly }),
    queryFn: () => inventoryApi.items(search, lowOnly),
    placeholderData: keepPreviousData,
  });

export const useStockTransactions = (f: TxnFilter) =>
  useQuery({
    queryKey: qk.inventory.transactions({ ...f }),
    queryFn: () => inventoryApi.transactions(f),
    placeholderData: keepPreviousData,
  });

function useInvalidate() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: qk.inventory.all }),
      qc.invalidateQueries({ queryKey: ['dashboard'] }),
    ]);
}

export function useSaveInventoryItem() {
  const done = useInvalidate();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: InventoryItemInput }) => inventoryApi.save(id, body),
    onSuccess: done,
  });
}
export function useAdjustStock() {
  const done = useInvalidate();
  return useMutation({ mutationFn: (body: AdjustmentInput) => inventoryApi.adjust(body), onSuccess: done });
}
