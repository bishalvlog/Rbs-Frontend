import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hubFallbackInterval } from '@/api/polling';
import { qk } from '@/api/queryKeys';
import { useHubStore } from '@/api/signalr';
import type { TableStatus } from '@/api/types';
import { useAuthStore } from '@/stores/authStore';
import { tablesApi } from './api';

/** Floor plan: live through TableStatusChanged; 15-second polling only while the hub is down. */
export function useTables() {
  const outletId = useAuthStore((s) => s.outletId);
  const live = useHubStore((s) => s.connected.tables);
  return useQuery({
    queryKey: qk.tables.list(outletId),
    queryFn: tablesApi.list,
    staleTime: 0,
    refetchInterval: hubFallbackInterval(live, 15_000),
  });
}

/** Refreshes the floor, the order lists and only the orders this action changed (not every cached order). */
function useInvalidateFloor() {
  const qc = useQueryClient();
  return (...orderIds: number[]) =>
    Promise.all([
      qc.invalidateQueries({ queryKey: qk.tables.all }),
      qc.invalidateQueries({ queryKey: [...qk.orders.all, 'list'] }),
      ...orderIds.map((id) => qc.invalidateQueries({ queryKey: qk.orders.detail(id) })),
    ]);
}

export function useOpenTableOrder() {
  const done = useInvalidateFloor();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: tablesApi.openOrder,
    // seating a booking marks it Seated
    onSuccess: (_r, v) =>
      Promise.all([done(), v.reservationId && qc.invalidateQueries({ queryKey: qk.reservations.all })]),
  });
}

/** Cleaning / cleaned changes the table only. */
export function useSetTableStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: TableStatus }) => tablesApi.setStatus(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.tables.all }),
  });
}

export function useTransferOrder() {
  const done = useInvalidateFloor();
  return useMutation({
    mutationFn: ({ orderId, tableId }: { orderId: number; tableId: number }) => tablesApi.transfer(orderId, tableId),
    onSuccess: (_r, v) => done(v.orderId),
  });
}

export function useMergeOrders() {
  const done = useInvalidateFloor();
  return useMutation({
    mutationFn: ({ target, source }: { target: number; source: number }) => tablesApi.merge(target, source),
    onSuccess: (_r, v) => done(v.target, v.source),
  });
}
