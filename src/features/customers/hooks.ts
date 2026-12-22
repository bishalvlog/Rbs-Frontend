import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qk } from '@/api/queryKeys';
import type { PaymentMethod } from '@/api/types';
import { customersApi } from './api';
import type { CustomerForm } from './schemas';

export const useCustomers = (search: string, page: number) =>
  useQuery({
    queryKey: qk.customers.search(search, page),
    queryFn: () => customersApi.search(search, page),
    placeholderData: keepPreviousData,
  });
export const useCustomerHistory = (id: number) =>
  useQuery({ queryKey: qk.customers.history(id), queryFn: () => customersApi.history(id) });

export function useSaveCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: { id?: number; values: CustomerForm }) =>
      id ? customersApi.update(id, values) : customersApi.create(values),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.customers.all }),
  });
}

export function useSettleCredit(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { amount: number; method: PaymentMethod; referenceNo?: string | null }) =>
      customersApi.settle(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.customers.all }),
  });
}
