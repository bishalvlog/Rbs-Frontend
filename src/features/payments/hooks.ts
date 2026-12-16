import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { qk } from '@/api/queryKeys';
import type { PaymentMethod } from '@/api/types';
import { newId } from '@/shared/lib/ids';
import { withOverride } from '@/shared/lib/override';
import { paymentsApi, type PaymentInput } from './api';

/**
 * Adds a payment. The idempotency key belongs to the attempt: it is reused when the same payment is retried
 * after a network error, and replaced after a success or when the cashier changes the payment.
 */
export function useAddPayment(billId: number) {
  const qc = useQueryClient();
  const attempt = useRef<{ key: string; signature: string } | null>(null);
  return useMutation({
    mutationFn: (body: PaymentInput) => {
      const signature = JSON.stringify(body);
      if (!attempt.current || attempt.current.signature !== signature) attempt.current = { key: newId(), signature };
      return paymentsApi.add(billId, body, attempt.current.key);
    },
    onSuccess: (bill) => {
      attempt.current = null;
      qc.setQueryData(qk.bills.detail(billId), bill);
      // the lists, not the bill just set from the response (that would refetch it at once)
      void qc.invalidateQueries({ queryKey: [...qk.bills.all, 'list'] });
      void qc.invalidateQueries({ queryKey: qk.shifts.all });
      void qc.invalidateQueries({ queryKey: qk.tables.all });
      void qc.invalidateQueries({ queryKey: [...qk.orders.all, 'list'] });
      void qc.invalidateQueries({ queryKey: qk.orders.detail(bill.orderId) });
    },
  });
}

/** Refund (FR-PAY-04): a credit note for the amount; needs bill.refund or a manager PIN. */
export function useRefund(billId: number) {
  const qc = useQueryClient();
  const key = useRef(newId());
  return useMutation({
    mutationFn: (body: {
      amount: number;
      reason: string;
      method?: PaymentMethod | null;
      referenceNo?: string | null;
    }) => withOverride((h) => paymentsApi.refund(billId, body, key.current, h)),
    onSuccess: (bill) => {
      key.current = newId();
      qc.setQueryData(qk.bills.detail(billId), bill);
      void qc.invalidateQueries({ queryKey: [...qk.bills.all, 'list'] });
      void qc.invalidateQueries({ queryKey: qk.shifts.all });
    },
  });
}
