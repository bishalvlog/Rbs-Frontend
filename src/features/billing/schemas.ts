import { dec } from '@/shared/lib/decimal';

/**
 * Limits from the bill request validators (backend Features/Bills/BillDtos.cs): ApplyDiscountRequestValidator
 * (lines 65-81), SetBillCustomerRequestValidator (83-90), EmailBillRequestValidator / SmsBillRequestValidator (123-131).
 */
export const BILL_LIMITS = {
  couponCode: 30,
  percentMax: 100,
  buyerName: 150,
  email: 150,
} as const;

export const PAN_PATTERN = /^\d{9}$/;
/** SmsBillRequestValidator and SaveCustomerRequestValidator: digits and +, 7 to 20 long. */
export const PHONE_PATTERN = /^[0-9+]{7,20}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** A discount value: zero or more, at most 2 decimals. */
const VALUE_PATTERN = /^\d+(\.\d{1,2})?$/;

export type DiscountKind = 'Percentage' | 'FlatAmount' | 'Scheme' | 'Coupon';

export interface DiscountInput {
  kind: DiscountKind;
  /** The typed percentage or amount (manual kinds). */
  value: string;
  coupon: string;
  hasScheme: boolean;
  scope: 'Bill' | 'Items';
  itemCount: number;
  /** Loyalty points that will be sent (already 0 on item discounts). */
  redeem: number;
}

export interface DiscountCheck {
  valid: boolean;
  errors: { value?: string; coupon?: string; items?: string };
}

/**
 * Mirrors ApplyDiscountRequestValidator and BillingService.ApplyDiscountAsync for what the browser can know:
 * a value 0 to 100 for a percentage (and not negative for an amount), a coupon of at most 30 characters, items chosen
 * for a manual or scheme item discount (a bill-wide scheme cannot pick lines itself), and something to apply.
 * Whether a scheme or coupon is valid today and covers the items is checked by the server.
 */
export function checkDiscount(d: DiscountInput): DiscountCheck {
  const errors: DiscountCheck['errors'] = {};
  let something = d.redeem > 0;

  if (d.kind === 'Percentage' || d.kind === 'FlatAmount') {
    const v = d.value.trim();
    if (v !== '' && !VALUE_PATTERN.test(v)) errors.value = 'Enter a number like 10 or 12.5';
    else if (v !== '') {
      const n = dec(v);
      if (d.kind === 'Percentage' && n.gt(BILL_LIMITS.percentMax)) errors.value = 'A percentage cannot exceed 100';
      if (n.gt(0)) something = true;
    }
  } else if (d.kind === 'Coupon') {
    const c = d.coupon.trim();
    if (c.length > BILL_LIMITS.couponCode) errors.coupon = 'At most 30 characters';
    if (c) something = true;
  } else if (d.hasScheme) something = true;

  if (d.kind !== 'Coupon' && d.scope === 'Items' && d.itemCount === 0) errors.items = 'Choose the items to discount';

  return { valid: something && Object.keys(errors).length === 0, errors };
}

/** SetBillCustomerRequestValidator: buyer name at most 150, PAN empty or 9 digits. */
export const buyerPanValid = (pan: string) => pan === '' || PAN_PATTERN.test(pan);

/** EmailBillRequestValidator / SmsBillRequestValidator. */
export function sendTargetValid(channel: 'email' | 'sms', to: string): boolean {
  return channel === 'email' ? to.length <= BILL_LIMITS.email && EMAIL_PATTERN.test(to) : PHONE_PATTERN.test(to);
}
