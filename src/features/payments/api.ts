import { http } from '@/api/client';
import type { BillDto, PaymentMethod } from '@/api/types';
import type { OverrideHeaders } from '@/shared/lib/override';

export interface PaymentInput {
  method: PaymentMethod;
  amount: number;
  tenderedAmount?: number | null;
  referenceNo?: string | null;
}

export const paymentsApi = {
  /** Gap C3: every attempt carries an Idempotency-Key; a retry of the same attempt reuses it. */
  add: (billId: number, body: PaymentInput, idempotencyKey: string) =>
    http.post<BillDto>(`/bills/${billId}/payments`, body, { headers: { 'Idempotency-Key': idempotencyKey } }),
  refund: (
    billId: number,
    body: { amount: number; reason: string; method?: PaymentMethod | null; referenceNo?: string | null },
    idempotencyKey: string,
    headers?: OverrideHeaders,
  ) =>
    http.post<BillDto>(`/bills/${billId}/refund`, body, { headers: { ...headers, 'Idempotency-Key': idempotencyKey } }),
};
