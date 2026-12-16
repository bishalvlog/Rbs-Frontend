import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { REFERENCE_STALE_MS } from '@/api/polling';
import { qk } from '@/api/queryKeys';
import { adminApi, type AuditFilter } from './api';

// Reference data: changed only from these admin screens, whose mutations invalidate exactly these keys
// (useAdminMutation below), so a long stale time is safe. Users and staff keep the default: lockouts and sign-ins
// change them outside this screen.
const ref = { staleTime: REFERENCE_STALE_MS };
export const useSettings = () => useQuery({ queryKey: qk.settings, queryFn: adminApi.settings, ...ref });
export const useStations = () => useQuery({ queryKey: qk.stations, queryFn: adminApi.stations.list, ...ref });
export const usePrinters = () => useQuery({ queryKey: qk.printers, queryFn: adminApi.printers.list, ...ref });
export const useTaxList = () => useQuery({ queryKey: qk.taxes, queryFn: adminApi.taxes.list, ...ref });
export const useTableList = () => useQuery({ queryKey: [...qk.tables.all, 'setup'], queryFn: adminApi.tables.list });
export const useDiscountList = () =>
  useQuery({ queryKey: qk.discounts(false), queryFn: adminApi.discounts.list, ...ref });
export const useUsers = () => useQuery({ queryKey: qk.users, queryFn: adminApi.users.list });
export const useRoles = () => useQuery({ queryKey: qk.roles, queryFn: adminApi.roles.list, ...ref });
export const usePermissions = () =>
  useQuery({ queryKey: qk.permissions, queryFn: adminApi.permissions, staleTime: Infinity });
export const useStaff = () => useQuery({ queryKey: qk.staff, queryFn: adminApi.staff.list });
export const useAuditLogs = (f: AuditFilter) =>
  useQuery({ queryKey: qk.auditLogs({ ...f }), queryFn: () => adminApi.audit(f), placeholderData: keepPreviousData });
export const useAuditFacets = () =>
  useQuery({
    queryKey: qk.auditFacets,
    // two independent lists: fetched in parallel, not one after the other
    queryFn: async () => {
      const [actions, entities] = await Promise.all([adminApi.auditActions(), adminApi.auditEntities()]);
      return { actions, entities };
    },
    staleTime: REFERENCE_STALE_MS,
  });

/** A mutation that refreshes the given lists when it succeeds. */
export function useAdminMutation<V, R = unknown>(fn: (v: V) => Promise<R>, ...keys: QueryKey[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => Promise.all(keys.map((queryKey) => qc.invalidateQueries({ queryKey }))),
  });
}
