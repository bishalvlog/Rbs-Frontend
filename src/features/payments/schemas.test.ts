import { describe, expect, it } from 'vitest';
import { refundSchema, tenderSchema } from './schemas';

const issues = (r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  Object.fromEntries((r.error?.issues ?? []).map((i) => [String(i.path[0]), i.message]));

describe('tenderSchema (AddPaymentRequestValidator)', () => {
  it('limits the card or wallet reference to 50 characters', () => {
    const s = tenderSchema(500, 'Card', 0);
    expect(s.safeParse({ amount: '500', reference: 'A'.repeat(50) }).success).toBe(true);
    expect(issues(s.safeParse({ amount: '500', reference: 'A'.repeat(51) }))).toEqual({
      reference: 'At most 50 characters',
    });
  });

  it('needs cash received of at least the amount', () => {
    const s = tenderSchema(500, 'Cash', 0);
    expect(issues(s.safeParse({ amount: '500', tendered: '400' }))).toEqual({
      tendered: 'Cash received is less than the amount',
    });
    expect(s.safeParse({ amount: '500', tendered: '1000' }).success).toBe(true);
  });

  it('rejects more than the balance and a negative amount', () => {
    const s = tenderSchema(500, 'Card', 0);
    expect(issues(s.safeParse({ amount: '501', reference: 'R1' }))).toEqual({
      amount: 'Amount is more than the balance',
    });
    expect(s.safeParse({ amount: '-1', reference: 'R1' }).success).toBe(false);
  });
});

describe('refundSchema (RefundBillRequestValidator)', () => {
  it('needs a reason of at least 3 and at most 200 characters', () => {
    const s = refundSchema(100);
    expect(issues(s.safeParse({ amount: '50', reason: 'no' }))).toEqual({
      reason: 'Give a reason of at least 3 characters',
    });
    expect(issues(s.safeParse({ amount: '50', reason: 'x'.repeat(201) }))).toEqual({
      reason: 'At most 200 characters',
    });
    expect(s.safeParse({ amount: '50', reason: 'Cold food' }).success).toBe(true);
  });

  it('keeps the amount above 0 and within the refundable amount', () => {
    const s = refundSchema(100);
    expect(s.safeParse({ amount: '0', reason: 'Cold food' }).success).toBe(false);
    expect(s.safeParse({ amount: '100.01', reason: 'Cold food' }).success).toBe(false);
    expect(s.safeParse({ amount: '100', reason: 'Cold food' }).success).toBe(true);
  });

  it('refuses a refund to the deposit and a credit refund without a customer', () => {
    expect(issues(refundSchema(100).safeParse({ amount: '10', reason: 'Cold food', method: 'Advance' }))).toEqual({
      method: 'Choose how the money is returned',
    });
    expect(issues(refundSchema(100, false).safeParse({ amount: '10', reason: 'Cold food', method: 'Credit' }))).toEqual(
      {
        method: 'Credit refunds need a customer on the bill',
      },
    );
    expect(refundSchema(100, true).safeParse({ amount: '10', reason: 'Cold food', method: 'Credit' }).success).toBe(
      true,
    );
  });

  it('limits the reference to 50 characters', () => {
    expect(
      refundSchema(100).safeParse({ amount: '10', reason: 'Cold food', method: 'Card', reference: 'R'.repeat(51) })
        .success,
    ).toBe(false);
  });
});
