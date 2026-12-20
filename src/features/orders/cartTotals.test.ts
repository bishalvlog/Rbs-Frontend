import type { CartLine } from '@/stores/cartStore';
import { order, orderItem } from '@/test/fixtures';
import { estimateCart, lineAmount, modifiersTotal, totalQuantity, unitTotal } from './cartTotals';

const line = (over: Partial<CartLine> = {}): CartLine => ({
  clientLineId: 'c1',
  menuItemId: 12,
  code: 'THALI',
  name: 'Veg thali',
  unitPrice: 450,
  quantity: 1,
  note: '',
  modifiers: [],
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

  it('adds the add-ons to the unit price and taxes them like the item', () => {
    const mods = [
      { modifierId: 1, name: 'Extra cheese', price: 0.1 },
      { modifierId: 2, name: 'Olives', price: 0.2 },
    ];
    expect(modifiersTotal(mods).toString()).toBe('0.3');
    expect(unitTotal({ unitPrice: 450, modifiers: mods }).toString()).toBe('450.3');
    expect(lineAmount({ unitPrice: 100, quantity: 3, modifiers: [{ price: 50 }] }).toString()).toBe('450');
    // thali 450 + cheese 50 = 500 (SC, VAT); with momo 600 and coke 180: SC 110, VAT (1280 + 110) x 13% = 180.7,
    // total 1570.7 -> 1571
    const withCheese = line({ modifiers: [{ modifierId: 1, name: 'Cheese', price: 50 }] });
    expect(estimateCart(order(), [withCheese], { serviceChargePct: 10, vatPct: 13 }).grandTotal.toString()).toBe(
      '1571',
    );
  });

  it('treats a missing add-on list as no add-ons', () => {
    expect(lineAmount({ unitPrice: 200, quantity: 2 }).toString()).toBe('400');
  });
});
