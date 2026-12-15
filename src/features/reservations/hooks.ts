import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qk } from '@/api/queryKeys';
import type { ReservationDto } from '@/api/types';
import { useAuthStore } from '@/stores/authStore';
import { reservationsApi, type ReservationInput } from './api';

export const useReservations = (date: string) => useQuery({ queryKey: qk.reservations.day(date), queryFn: () => reservationsApi.day(date), refetchInterval: 60_000 });
export const useFloorTables = () => {
  const outletId = useAuthStore((s) => s.outletId);
  return useQuery({ queryKey: qk.tables.list(outletId), queryFn: reservationsApi.tables });
};

function useDone() {
  const qc = useQueryClient();
  return () => Promise.all([qc.invalidateQueries({ queryKey: qk.reservations.all }), qc.invalidateQueries({ queryKey: qk.tables.all })]);
}

export function useSaveReservation() {
  const done = useDone();
  return useMutation({ mutationFn: ({ id, body }: { id?: number; body: ReservationInput }) => (id ? reservationsApi.update(id, body) : reservationsApi.create(body)), onSuccess: done });
}
export function useCancelReservation() {
  const done = useDone();
  return useMutation({ mutationFn: ({ id, refund }: { id: number; refund: boolean }) => reservationsApi.cancel(id, refund), onSuccess: done });
}
export function useSeatReservation() {
  const done = useDone();
  return useMutation({ mutationFn: (r: ReservationDto) => reservationsApi.seat(r), onSuccess: done });
}
