import type { BillDto } from '@/api/types';
import { bill } from '@/test/fixtures';
import { discountPreview, type DiscountChoice } from './discountPreview';

type BillItemDto = BillDto['items'][number];

const line = (over: Partial<BillItemDto>): BillItemDto => ({
  billItemId: 1,
  orderItemId: 1,
  name: 'Chicken momo',
  quantity: 2,
  unitPrice: 300,
  amount: 600,
  discountAmount: 0,
  discountName: null,
  isServiceChargeable: true,
  taxId: 1,
  ...over,
});

// momo 600 + coke 180 + rice 400, all service-chargeable and VAT-able; SC 10%, VAT 13%
const items = [
  line({}),
  line({ billItemId: 2, name: 'Coke', amount: 180 }),
  line({ billItemId: 3, name: 'Rice', amount: 400 }),
];
const choice = (over: Partial<DiscountChoice>): DiscountChoice => ({
  scope: 'Bill',
  isPercentage: false,
  value: 0,
  billItemIds: [],
  points: 0,
  pointValue: 1,
  ...over,
});

describe('discountPreview (mirrors BillingService.ApplyDiscountAsync)', () => {
  it('applies a flat item discount in full to EACH chosen line, not spread once across them', () => {
    const p = discountPreview(
      bill({ items, subTotal: 1180 }),
      choice({ scope: 'Items', value: 100, billItemIds: [1, 2] }),
    );
    expect(p.itemDiscount.toString()).toBe('200');
    expect(p.billDiscount.toString()).toBe('0');
  });

  it('caps a flat item discount at the line amount and a percentage at the scheme cap, per line', () => {
    const flat = discountPreview(bill({ items }), choice({ scope: 'Items', value: 250, billItemIds: [2, 3] }));
    expect(flat.itemDiscount.toString()).toBe('430'); // 180 (whole coke) + 250
    const pct = discountPreview(
      bill({ items }),
      choice({ scope: 'Items', isPercentage: true, value: 50, cap: 100, billItemIds: [1, 3] }),
    );
    expect(pct.itemDiscount.toString()).toBe('200'); // min(300, 100) + min(200, 100)
  });

  it('ignores loyalty points on an item discount and keeps the existing bill discount', () => {
    const p = discountPreview(
      bill({ items, billDiscountAmount: 50 }),
      choice({ scope: 'Items', value: 10, billItemIds: [1], points: 500 }),
    );
    expect(p.itemDiscount.toString()).toBe('10');
    expect(p.billDiscount.toString()).toBe('50');
  });

  it('bases a bill discount on the total after existing item discounts and keeps those item discounts', () => {
    const withItemDisc = [line({ discountAmount: 100 }), items[1]!, items[2]!];
    const p = discountPreview(bill({ items: withItemDisc }), choice({ isPercentage: true, value: 10 }));
    expect(p.itemDiscount.toString()).toBe('100');
    expect(p.billDiscount.toString()).toBe('108'); // 10% of 1080, not of 1180
    expect(p.discount.toString()).toBe('208');
  });

  it('adds redeemed points to the bill discount, never above the total after item discounts', () => {
    const p = discountPreview(bill({ items }), choice({ value: 100, points: 30, pointValue: 2.5 }));
    expect(p.billDiscount.toString()).toBe('175');
    const capped = discountPreview(bill({ items }), choice({ value: 1000, points: 500 }));
    expect(capped.billDiscount.toString()).toBe('1180');
    expect(capped.grandTotal.toString()).toBe('0');
  });

  it('clears the chosen lines when the value is 0, as the backend does', () => {
    const discounted = [line({ discountAmount: 60 }), items[1]!];
    const p = discountPreview(bill({ items: discounted }), choice({ scope: 'Items', value: 0, billItemIds: [1] }));
    expect(p.itemDiscount.toString()).toBe('0');
  });
});
