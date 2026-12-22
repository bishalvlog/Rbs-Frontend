import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qk } from '@/api/queryKeys';
import type { PaymentMethod } from '@/api/types';
import { usePerm } from '@/shared/components/Can';
import { Perm } from '@/shared/constants/permissions';
import { shiftsApi } from './api';

export function useCurrentShift() {
  const allowed = usePerm(Perm.ShiftManage);
  return useQuery({ queryKey: qk.shifts.current, queryFn: shiftsApi.current, enabled: allowed, staleTime: 30_000 });
}

export const useShifts = (from: string, to: string) =>
  useQuery({ queryKey: qk.shifts.list({ from, to }), queryFn: () => shiftsApi.list(from, to) });

export const useShiftReport = (id: number | null, type: 'X' | 'Z') =>
  useQuery({
    queryKey: [...qk.shifts.all, 'report', id, type],
    queryFn: () => shiftsApi.report(id!, type),
    enabled: !!id,
  });

export function useOpenShift() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: shiftsApi.open,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.shifts.all }),
  });
}

export function useCloseShift() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, counted }: { id: number; counted: { method: PaymentMethod; amount: number }[] }) =>
      shiftsApi.close(id, counted),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.shifts.all }),
  });
}
