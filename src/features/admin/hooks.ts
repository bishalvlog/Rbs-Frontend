import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { qk } from '@/api/queryKeys';
import { adminApi, type AuditFilter, type ErrorFilter } from './api';

export const useSettings = () => useQuery({ queryKey: qk.settings, queryFn: adminApi.settings });
export const useStations = () => useQuery({ queryKey: qk.stations, queryFn: adminApi.stations.list });
export const usePrinters = () => useQuery({ queryKey: qk.printers, queryFn: adminApi.printers.list });
export const useTaxList = () => useQuery({ queryKey: qk.taxes, queryFn: adminApi.taxes.list });
export const useTableList = () => useQuery({ queryKey: [...qk.tables.all, 'setup'], queryFn: adminApi.tables.list });
export const useDiscountList = () => useQuery({ queryKey: qk.discounts(false), queryFn: adminApi.discounts.list });
export const useUsers = () => useQuery({ queryKey: qk.users, queryFn: adminApi.users.list });
export const useRoles = () => useQuery({ queryKey: qk.roles, queryFn: adminApi.roles.list });
export const usePermissions = () =>
  useQuery({ queryKey: qk.permissions, queryFn: adminApi.permissions, staleTime: Infinity });
export const useNavMenus = () => useQuery({ queryKey: qk.navMenus, queryFn: adminApi.navMenus.list });
export const useStaff = () => useQuery({ queryKey: qk.staff, queryFn: adminApi.staff.list });
export const useAuditLogs = (f: AuditFilter) =>
  useQuery({ queryKey: qk.auditLogs({ ...f }), queryFn: () => adminApi.audit(f), placeholderData: keepPreviousData });
export const useAuditFacets = () =>
  useQuery({
    queryKey: qk.auditFacets,
    queryFn: async () => ({ actions: await adminApi.auditActions(), entities: await adminApi.auditEntities() }),
    staleTime: 5 * 60_000,
  });

export const useErrorLogs = (f: ErrorFilter) =>
  useQuery({ queryKey: qk.errorLogs({ ...f }), queryFn: () => adminApi.errors(f), placeholderData: keepPreviousData });
export const useErrorLog = (id: number | null) =>
  useQuery({ queryKey: qk.errorLog(id ?? 0), queryFn: () => adminApi.error(id!), enabled: id !== null });
export const useErrorModules = () =>
  useQuery({ queryKey: qk.errorModules, queryFn: adminApi.errorModules, staleTime: 5 * 60_000 });
/** Status change: the row, its detail and the list all refresh. */
export const useSetErrorStatus = () => useAdminMutation(adminApi.setErrorStatus, ['error-logs']);

/** A mutation that refreshes the given lists when it succeeds. */
export function useAdminMutation<V, R = unknown>(fn: (v: V) => Promise<R>, ...keys: QueryKey[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => Promise.all(keys.map((queryKey) => qc.invalidateQueries({ queryKey }))),
  });
}
