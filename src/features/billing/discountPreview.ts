import type { BillDto } from '@/api/types';
import { discountValue, previewBill, type BillPreview } from '@/shared/lib/billCalc';
import { D, dec, round2, type DecimalInput } from '@/shared/lib/decimal';

export interface DiscountChoice {
  scope: 'Bill' | 'Items';
  isPercentage: boolean;
  /** The percentage or flat amount; 0 removes the discount. */
  value: DecimalInput;
  /** The scheme's cap on the discount, if any. */
  cap?: DecimalInput | null;
  /** Bill lines the discount goes on (scope Items). */
  billItemIds: number[];
  /** Loyalty points to redeem; only on the whole bill. */
  points: number;
  pointValue: DecimalInput;
}

/**
 * The bill after a discount, mirroring BillingService.ApplyDiscountAsync:
 * - Items: the full value applies to EACH chosen line (a percentage of that line, or the flat amount capped at the line);
 *   other lines keep their item discounts and the bill discount is unchanged. Loyalty points are not used here.
 * - Bill: the value applies to the total after the existing item discounts, which stay; redeemed points add
 *   round2(points x point value); the bill discount never exceeds that total.
 */
export function discountPreview(bill: BillDto, c: DiscountChoice): BillPreview {
  const value = dec(c.value);
  const chosen = new Set(c.billItemIds);
  const lines = bill.items.map((i) => ({
    amount: i.amount,
    serviceChargeable: i.isServiceChargeable,
    vatable: i.taxId != null,
    itemDiscount:
      c.scope === 'Items' && chosen.has(i.billItemId)
        ? value.isZero()
          ? dec(0)
          : discountValue(c.isPercentage, value, i.amount, c.cap)
        : dec(i.discountAmount),
  }));

  let billDiscount: D;
  if (c.scope === 'Items') {
    billDiscount = dec(bill.billDiscountAmount);
  } else {
    const afterItems = bill.items.reduce((s, i) => s.plus(i.amount).minus(i.discountAmount), dec(0));
    const amount = value.isZero() ? dec(0) : discountValue(c.isPercentage, value, afterItems, c.cap);
    const loyalty = round2(dec(c.points).times(c.pointValue));
    billDiscount = D.min(afterItems, amount.plus(loyalty));
  }
  return previewBill(lines, billDiscount, { serviceChargePct: bill.serviceChargeRate, vatPct: bill.vatRate });
}
