import { z } from 'zod';
import { dec } from '@/shared/lib/decimal';
import { NEEDS_REFERENCE } from '@/shared/constants/enums';
import type { PaymentMethod } from '@/api/types';

const money = z.string().regex(/^\d+(\.\d{1,2})?$/, 'Enter an amount like 250 or 250.50');

/** Mirrors AddPaymentRequestValidator and the payment rules in PaymentService. */
export function tenderSchema(balance: number, method: PaymentMethod, depositAvailable: number) {
  return z
    .object({ amount: money, tendered: z.string().optional(), reference: z.string().max(100).optional() })
    .superRefine((v, ctx) => {
      const amount = dec(v.amount || '0');
      if (amount.lte(0)) ctx.addIssue({ code: 'custom', path: ['amount'], message: 'Amount must be more than zero' });
      if (amount.gt(balance)) ctx.addIssue({ code: 'custom', path: ['amount'], message: 'Amount is more than the balance' });
      if (method === 'Advance' && amount.gt(depositAvailable)) ctx.addIssue({ code: 'custom', path: ['amount'], message: 'More than the deposit left' });
      if (method === 'Cash') {
        if (!v.tendered || !/^\d+(\.\d{1,2})?$/.test(v.tendered)) ctx.addIssue({ code: 'custom', path: ['tendered'], message: 'Enter the cash received' });
        else if (dec(v.tendered).lt(amount)) ctx.addIssue({ code: 'custom', path: ['tendered'], message: 'Cash received is less than the amount' });
      }
      if (NEEDS_REFERENCE.includes(method) && !v.reference?.trim()) ctx.addIssue({ code: 'custom', path: ['reference'], message: 'Enter the approval or transaction reference' });
    });
}

export const refundSchema = (max: number) =>
  z.object({
    amount: money.refine((v) => dec(v).gt(0) && dec(v).lte(max), 'Between 0 and the refundable amount'),
    reason: z.string().trim().min(3, 'Give a reason').max(200),
  });
