import { describe, expect, it } from 'vitest';
import { buyerPanValid, checkDiscount, sendTargetValid, type DiscountInput } from './schemas';

const base: DiscountInput = {
  kind: 'Percentage',
  value: '',
  coupon: '',
  hasScheme: false,
  scope: 'Bill',
  itemCount: 0,
  redeem: 0,
};

describe('checkDiscount (ApplyDiscountRequestValidator)', () => {
  it('accepts a percentage up to 100 and rejects more', () => {
    expect(checkDiscount({ ...base, value: '100' }).valid).toBe(true);
    expect(checkDiscount({ ...base, value: '100.01' })).toEqual({
      valid: false,
      errors: { value: 'A percentage cannot exceed 100' },
    });
  });

  it('rejects junk, negatives and more than 2 decimals', () => {
    for (const value of ['-5', 'abc', '1e3', '10.555'])
      expect(checkDiscount({ ...base, value }).errors.value).toBe('Enter a number like 10 or 12.5');
  });

  it('needs something to apply: a value, points, a scheme or a coupon', () => {
    expect(checkDiscount({ ...base, value: '0' }).valid).toBe(false);
    expect(checkDiscount({ ...base, value: '', redeem: 50 }).valid).toBe(true);
    expect(checkDiscount({ ...base, kind: 'Scheme' }).valid).toBe(false);
    expect(checkDiscount({ ...base, kind: 'Scheme', hasScheme: true }).valid).toBe(true);
    expect(checkDiscount({ ...base, kind: 'Coupon', coupon: '  ' }).valid).toBe(false);
  });

  it('allows a flat amount over 100', () => {
    expect(checkDiscount({ ...base, kind: 'FlatAmount', value: '500' }).valid).toBe(true);
  });

  it('needs chosen items for an item discount', () => {
    const items = { ...base, value: '10', scope: 'Items' as const };
    expect(checkDiscount(items).errors.items).toBe('Choose the items to discount');
    expect(checkDiscount({ ...items, itemCount: 2 }).valid).toBe(true);
    // a coupon is sent on the whole bill; an item coupon picks its own lines on the server
    expect(checkDiscount({ ...items, kind: 'Coupon', coupon: 'DASHAIN' }).valid).toBe(true);
  });

  it('limits a coupon code to 30 characters', () => {
    expect(checkDiscount({ ...base, kind: 'Coupon', coupon: 'X'.repeat(31) }).errors.coupon).toBe(
      'At most 30 characters',
    );
    expect(checkDiscount({ ...base, kind: 'Coupon', coupon: 'X'.repeat(30) }).valid).toBe(true);
  });
});

describe('bill customer and sending', () => {
  it('takes an empty PAN or exactly 9 digits', () => {
    expect(buyerPanValid('')).toBe(true);
    expect(buyerPanValid('123456789')).toBe(true);
    expect(buyerPanValid('12345678')).toBe(false);
  });

  it('checks the email and phone like the API', () => {
    expect(sendTargetValid('email', 'guest@example.com')).toBe(true);
    expect(sendTargetValid('email', 'guest@example')).toBe(false);
    expect(sendTargetValid('email', `${'a'.repeat(140)}@example.com`)).toBe(false);
    expect(sendTargetValid('sms', '+9779812345678')).toBe(true);
    expect(sendTargetValid('sms', '98123')).toBe(false);
    expect(sendTargetValid('sms', '9812-345678')).toBe(false);
  });
});
