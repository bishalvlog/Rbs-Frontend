import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useHubFallback } from '@/api/polling';
import { qk } from '@/api/queryKeys';
import type { ReservationDto } from '@/api/types';
import { useAuthStore } from '@/stores/authStore';
import { reservationsApi, type ReservationInput } from './api';

/**
 * A day's bookings. Booking, editing, cancelling and seating raise TableStatusChanged, which refreshes this list, so
 * the 60-second poll runs only while the tables hub is down. No-shows are marked by a server job that sends no event
 * (NoShowService), so a 5-minute safety poll stays on while live; the no-show threshold is at least 5 minutes anyway.
 */
export function useReservations(date: string) {
  const live = useHubFallback('tables', 60_000, 5 * 60_000);
  return useQuery({ queryKey: qk.reservations.day(date), queryFn: () => reservationsApi.day(date), ...live });
}
export const useFloorTables = () => {
  const outletId = useAuthStore((s) => s.outletId);
  return useQuery({ queryKey: qk.tables.list(outletId), queryFn: reservationsApi.tables });
};

function useDone() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: qk.reservations.all }),
      qc.invalidateQueries({ queryKey: qk.tables.all }),
    ]);
}

export function useSaveReservation() {
  const done = useDone();
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: ReservationInput }) =>
      id ? reservationsApi.update(id, body) : reservationsApi.create(body),
    onSuccess: done,
  });
}
export function useCancelReservation() {
  const done = useDone();
  return useMutation({
    mutationFn: ({ id, refund }: { id: number; refund: boolean }) => reservationsApi.cancel(id, refund),
    onSuccess: done,
  });
}
export function useSeatReservation() {
  const done = useDone();
  return useMutation({ mutationFn: (r: ReservationDto) => reservationsApi.seat(r), onSuccess: done });
}
