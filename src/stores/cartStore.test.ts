import { beforeEach, describe, expect, it } from 'vitest';
import { useCartStore } from './cartStore';

const item = {
  menuItemId: 10,
  code: 'MOMO',
  name: 'Chicken momo',
  unitPrice: 300,
  serviceChargeable: true,
  vatable: true,
};

describe('cart store (gap I13)', () => {
  beforeEach(() => useCartStore.setState({ carts: {} }));

  it('keeps carts per user and order so two waiters on one tablet never mix lines', () => {
    const s = useCartStore.getState();
    s.add(1, 42, item);
    s.add(1, 42, item);
    s.add(2, 42, item, 3);
    const carts = useCartStore.getState().carts;
    expect(carts['1:42']!.lines).toHaveLength(1);
    expect(carts['1:42']!.lines[0]!.quantity).toBe(2);
    expect(carts['2:42']!.lines[0]!.quantity).toBe(3);
    expect(
      useCartStore
        .getState()
        .othersFor(1, 42)
        .map((c) => c.userId),
    ).toEqual([2]);
  });

  it('removes a line when its quantity drops to zero and clears a cart', () => {
    const s = useCartStore.getState();
    s.add(1, 42, item);
    const id = useCartStore.getState().carts['1:42']!.lines[0]!.clientLineId;
    s.setNote(1, 42, id, 'No onion');
    expect(useCartStore.getState().carts['1:42']!.lines[0]!.note).toBe('No onion');
    s.setQuantity(1, 42, id, 0);
    expect(useCartStore.getState().carts['1:42']?.lines ?? []).toHaveLength(0);
    s.add(1, 42, item);
    s.clear(1, 42);
    expect(useCartStore.getState().carts['1:42']).toBeUndefined();
  });

  it('keeps the same item with different add-ons on separate lines, in any pick order', () => {
    const s = useCartStore.getState();
    const cheese = { modifierId: 1, name: 'Extra cheese', price: 50 };
    const olives = { modifierId: 2, name: 'Olives', price: 30 };
    s.add(1, 42, item);
    s.add(1, 42, { ...item, modifiers: [cheese, olives] });
    s.add(1, 42, { ...item, modifiers: [olives, cheese] });
    s.add(1, 42, { ...item, modifiers: [cheese] });
    const lines = useCartStore.getState().carts['1:42']!.lines;
    expect(lines.map((l) => [l.modifiers.length, l.quantity])).toEqual([
      [0, 1],
      [2, 2],
      [1, 1],
    ]);
    s.customise(1, 42, lines[2]!.clientLineId, [olives], 'Well done');
    expect(useCartStore.getState().carts['1:42']!.lines[2]).toMatchObject({ modifiers: [olives], note: 'Well done' });
  });
});
