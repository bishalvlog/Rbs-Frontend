import type { CartLine } from '@/stores/cartStore';
import { order, orderItem } from '@/test/fixtures';
import { estimateCart, lineAmount, totalQuantity } from './cartTotals';

const line = (over: Partial<CartLine> = {}): CartLine => ({
  clientLineId: 'c1',
  menuItemId: 12,
  code: 'THALI',
  name: 'Veg thali',
  unitPrice: 450,
  quantity: 1,
  note: '',
  serviceChargeable: true,
  vatable: true,
  ...over,
});

describe('cart totals (PM-11)', () => {
  it('estimates the same grand total the cart panel shows, with service charge and VAT, ignoring voided items', () => {
    const o = order({ items: [...order().items, orderItem({ orderItemId: 9, status: 'Void', lineTotal: 999 })] });
    // momo 600 (SC, VAT) + coke 180 (VAT) + thali 450 (SC, VAT): SC 105, VAT 173.55, total 1508.55 -> 1509
    expect(estimateCart(o, [line()], { serviceChargePct: 10, vatPct: 13 }).grandTotal.toString()).toBe('1509');
  });

  it('counts quantities, not lines, and multiplies prices in decimals', () => {
    expect(totalQuantity([...order().items, line({ quantity: 2 })]).toString()).toBe('7');
    expect(lineAmount({ unitPrice: 0.1, quantity: 3 }).toString()).toBe('0.3');
  });
});
