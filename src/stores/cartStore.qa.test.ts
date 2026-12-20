import { beforeEach, describe, expect, it } from 'vitest';
import { estimateCart, lineAmount } from '@/features/orders/cartTotals';
import { order } from '@/test/fixtures';
import { useCartStore } from './cartStore';

const item = { menuItemId: 10, code: 'PIZZA', name: 'Pizza', unitPrice: 600, serviceChargeable: true, vatable: true };
const cheese = { modifierId: 11, name: 'Extra cheese', price: 50 };
const mozza = { modifierId: 12, name: 'Mozzarella', price: 80 };

describe('cart store with add-ons (QA)', () => {
  beforeEach(() => useCartStore.setState({ carts: {} }));

  it('upgrades a v0 persisted cart (lines without add-ons) so nothing breaks or is lost', async () => {
    localStorage.setItem(
      'rbs-cart',
      JSON.stringify({
        version: 0,
        state: {
          carts: {
            '1:42': {
              userId: 1,
              orderId: 42,
              updatedAt: '2026-12-19T10:00:00Z',
              lines: [{ ...item, clientLineId: 'a', quantity: 2, note: 'No onion' }],
            },
          },
        },
      }),
    );
    await useCartStore.persist.rehydrate();
    const line = useCartStore.getState().carts['1:42']!.lines[0]!;
    expect(line).toMatchObject({ clientLineId: 'a', quantity: 2, note: 'No onion', modifiers: [] });
    expect(lineAmount(line).toNumber()).toBe(1200);
    // the same item without add-ons merges into the migrated line instead of making a second one
    useCartStore.getState().add(1, 42, { ...item, note: 'No onion' });
    expect(useCartStore.getState().carts['1:42']!.lines).toHaveLength(1);
    expect(useCartStore.getState().carts['1:42']!.lines[0]!.quantity).toBe(3);
  });

  it('merges a repeat of the same add-on set and note, but not a different note', () => {
    const s = useCartStore.getState();
    s.add(1, 42, { ...item, modifiers: [cheese, mozza] });
    s.add(1, 42, { ...item, modifiers: [mozza, cheese] });
    s.add(1, 42, { ...item, modifiers: [cheese, mozza], note: 'Well done' });
    const lines = useCartStore.getState().carts['1:42']!.lines;
    expect(lines.map((l) => l.quantity)).toEqual([2, 1]);
  });

  it('previews the order total with add-ons taxed and service-charged like the backend (QA money check)', () => {
    // Backend ModifierTests.Bill_lines_rate_the_item_with_its_modifiers_and_tax_them_like_the_item:
    // (600 + 130) x 2 + 600 = 2,060; SC 10% = 206; VAT 13% of 2,266 = 294.58; grand total 2,561 (rounded)
    const s = useCartStore.getState();
    s.add(1, 42, { ...item, modifiers: [cheese, mozza] }, 2);
    s.add(1, 42, item);
    const lines = useCartStore.getState().carts['1:42']!.lines;
    const empty = { ...order(), items: [] };
    const p = estimateCart(empty, lines, { serviceChargePct: 10, vatPct: 13 });
    expect(p.subTotal.toNumber()).toBe(2060);
    expect(p.serviceCharge.toNumber()).toBe(206);
    expect(p.vat.toNumber()).toBe(294.58);
    expect(p.grandTotal.toNumber()).toBe(2561);
  });
});
