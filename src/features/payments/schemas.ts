import { z } from 'zod';
import { dec } from '@/shared/lib/decimal';
import { NEEDS_REFERENCE } from '@/shared/constants/enums';
import type { PaymentMethod } from '@/api/types';

/**
 * Limits from AddPaymentRequestValidator and RefundBillRequestValidator (backend Features/Bills/BillDtos.cs:92-121).
 * The refund reason minimum of 3 is the app's audit rule (ConfirmDialog); the API itself only needs it non-empty.
 */
export const PAYMENT_LIMITS = { reference: 50, reasonMin: 3, reasonMax: 200 } as const;

/** A positive or zero amount with at most 2 decimals (PrecisionScale(18, 2)). */
export const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;
const money = z.string().regex(MONEY_PATTERN, 'Enter an amount like 250 or 250.50');

/** Mirrors AddPaymentRequestValidator and the payment rules in PaymentService. */
export function tenderSchema(balance: number, method: PaymentMethod, depositAvailable: number) {
  return z
    .object({
      amount: money,
      tendered: z.string().optional(),
      reference: z.string().max(PAYMENT_LIMITS.reference, 'At most 50 characters').optional(),
    })
    .superRefine((v, ctx) => {
      const amount = dec(v.amount || '0');
      if (amount.lte(0)) ctx.addIssue({ code: 'custom', path: ['amount'], message: 'Amount must be more than zero' });
      if (amount.gt(balance))
        ctx.addIssue({ code: 'custom', path: ['amount'], message: 'Amount is more than the balance' });
      if (method === 'Advance' && amount.gt(depositAvailable))
        ctx.addIssue({ code: 'custom', path: ['amount'], message: 'More than the deposit left' });
      if (method === 'Cash') {
        if (!v.tendered || !MONEY_PATTERN.test(v.tendered))
          ctx.addIssue({ code: 'custom', path: ['tendered'], message: 'Enter the cash received' });
        else if (dec(v.tendered).lt(amount))
          ctx.addIssue({ code: 'custom', path: ['tendered'], message: 'Cash received is less than the amount' });
      }
      if (NEEDS_REFERENCE.includes(method) && !v.reference?.trim())
        ctx.addIssue({ code: 'custom', path: ['reference'], message: 'Enter the approval or transaction reference' });
    });
}

/**
 * Mirrors RefundBillRequestValidator and PaymentService.RefundAsync: amount > 0 and at most the refundable amount,
 * a reason, no refund "to the deposit", and a credit refund only when the bill has a customer.
 */
export const refundSchema = (max: number, hasCustomer = true) =>
  z
    .object({
      amount: money.refine((v) => dec(v).gt(0) && dec(v).lte(max), 'Between 0 and the refundable amount'),
      reason: z
        .string()
        .trim()
        .min(PAYMENT_LIMITS.reasonMin, 'Give a reason of at least 3 characters')
        .max(PAYMENT_LIMITS.reasonMax, 'At most 200 characters'),
      method: z.string().optional(),
      reference: z.string().max(PAYMENT_LIMITS.reference, 'At most 50 characters').optional(),
    })
    .superRefine((v, ctx) => {
      if (v.method === 'Advance')
        ctx.addIssue({ code: 'custom', path: ['method'], message: 'Choose how the money is returned' });
      if (v.method === 'Credit' && !hasCustomer)
        ctx.addIssue({ code: 'custom', path: ['method'], message: 'Credit refunds need a customer on the bill' });
    });
