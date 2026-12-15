import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useHubStore } from '@/api/signalr';
import { qk } from '@/api/queryKeys';
import type { TableStatus } from '@/api/types';
import { useAuthStore } from '@/stores/authStore';
import { tablesApi } from './api';

/** Floor plan: live through TableStatusChanged; 15-second polling only while the hub is down. */
export function useTables() {
  const outletId = useAuthStore((s) => s.outletId);
  const live = useHubStore((s) => s.connected.tables);
  return useQuery({ queryKey: qk.tables.list(outletId), queryFn: tablesApi.list, staleTime: 0, refetchInterval: live ? false : 15_000 });
}

function useInvalidateFloor() {
  const qc = useQueryClient();
  return () => Promise.all([qc.invalidateQueries({ queryKey: qk.tables.all }), qc.invalidateQueries({ queryKey: qk.orders.all })]);
}

export function useOpenTableOrder() {
  const done = useInvalidateFloor();
  return useMutation({ mutationFn: tablesApi.openOrder, onSuccess: done });
}

export function useSetTableStatus() {
  const done = useInvalidateFloor();
  return useMutation({ mutationFn: ({ id, status }: { id: number; status: TableStatus }) => tablesApi.setStatus(id, status), onSuccess: done });
}

export function useTransferOrder() {
  const done = useInvalidateFloor();
  return useMutation({ mutationFn: ({ orderId, tableId }: { orderId: number; tableId: number }) => tablesApi.transfer(orderId, tableId), onSuccess: done });
}

export function useMergeOrders() {
  const done = useInvalidateFloor();
  return useMutation({ mutationFn: ({ target, source }: { target: number; source: number }) => tablesApi.merge(target, source), onSuccess: done });
}
