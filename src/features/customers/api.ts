import { http } from '@/api/client';
import type { CustomerDto, CustomerHistoryDto, Paged, PaymentMethod } from '@/api/types';
import type { CustomerForm } from './schemas';

const clean = (v: CustomerForm) => ({
  ...v,
  email: v.email || null,
  panNo: v.panNo || null,
  address: v.address || null,
  dateOfBirth: v.dateOfBirth || null,
});

export const customersApi = {
  search: (search: string, page: number) =>
    http.get<Paged<CustomerDto>>('/customers', { params: { search: search || undefined, page, pageSize: 25 } }),
  get: (id: number) => http.get<CustomerDto>(`/customers/${id}`),
  history: (id: number) => http.get<CustomerHistoryDto>(`/customers/${id}/history`),
  create: (v: CustomerForm) => http.post<CustomerDto>('/customers', clean(v)),
  update: (id: number, v: CustomerForm) => http.put<CustomerDto>(`/customers/${id}`, clean(v)),
  settle: (id: number, body: { amount: number; method: PaymentMethod; referenceNo?: string | null }) =>
    http.post<CustomerDto>(`/customers/${id}/credit-settlements`, body),
};
