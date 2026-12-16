import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { newId } from '@/shared/lib/ids';

/** A line typed on the POS but not yet sent to the server. */
export interface CartLine {
  clientLineId: string;
  menuItemId: number;
  code: string;
  name: string;
  unitPrice: number;
  quantity: number;
  note: string;
  serviceChargeable: boolean;
  vatable: boolean;
}

export interface Cart {
  userId: number;
  orderId: number;
  lines: CartLine[];
  updatedAt: string;
}

/** Gap I13: carts are keyed by user AND order, so a shared tablet never mixes two waiters' unsent lines. */
export const cartKey = (userId: number, orderId: number) => `${userId}:${orderId}`;

interface CartState {
  carts: Record<string, Cart>;
  add: (
    userId: number,
    orderId: number,
    item: Omit<CartLine, 'clientLineId' | 'quantity' | 'note'>,
    quantity?: number,
  ) => void;
  setQuantity: (userId: number, orderId: number, clientLineId: string, quantity: number) => void;
  setNote: (userId: number, orderId: number, clientLineId: string, note: string) => void;
  remove: (userId: number, orderId: number, clientLineId: string) => void;
  /** Removes the given lines (those just sent), keeping any line added meanwhile. */
  removeLines: (userId: number, orderId: number, clientLineIds: string[]) => void;
  clear: (userId: number, orderId: number) => void;
  /** Unsent carts other users left on this order (shown as a warning). */
  othersFor: (userId: number, orderId: number) => Cart[];
}

/** AddItemsRequestValidator (backend Features/Orders/OrderDtos.cs:41-54): quantity 1 to 999 per line. */
export const MAX_LINE_QUANTITY = 999;
const capQty = (q: number) => Math.min(q, MAX_LINE_QUANTITY);

const touch = (cart: Cart, lines: CartLine[]): Cart => ({ ...cart, lines, updatedAt: new Date().toISOString() });

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => {
      const update = (userId: number, orderId: number, fn: (lines: CartLine[]) => CartLine[]) =>
        set((s) => {
          const key = cartKey(userId, orderId);
          const cart = s.carts[key] ?? { userId, orderId, lines: [], updatedAt: '' };
          const lines = fn(cart.lines);
          const carts = { ...s.carts };
          if (lines.length === 0) delete carts[key];
          else carts[key] = touch(cart, lines);
          return { carts };
        });
      return {
        carts: {},
        add: (userId, orderId, item, quantity = 1) =>
          update(userId, orderId, (lines) => {
            const same = lines.find((l) => l.menuItemId === item.menuItemId && l.note === '');
            if (same) return lines.map((l) => (l === same ? { ...l, quantity: capQty(l.quantity + quantity) } : l));
            return [...lines, { ...item, clientLineId: newId(), quantity: capQty(quantity), note: '' }];
          }),
        setQuantity: (userId, orderId, id, quantity) =>
          update(userId, orderId, (lines) =>
            quantity <= 0
              ? lines.filter((l) => l.clientLineId !== id)
              : lines.map((l) => (l.clientLineId === id ? { ...l, quantity: capQty(quantity) } : l)),
          ),
        setNote: (userId, orderId, id, note) =>
          update(userId, orderId, (lines) => lines.map((l) => (l.clientLineId === id ? { ...l, note } : l))),
        remove: (userId, orderId, id) => update(userId, orderId, (lines) => lines.filter((l) => l.clientLineId !== id)),
        removeLines: (userId, orderId, ids) =>
          update(userId, orderId, (lines) => lines.filter((l) => !ids.includes(l.clientLineId))),
        clear: (userId, orderId) => update(userId, orderId, () => []),
        othersFor: (userId, orderId) =>
          Object.values(get().carts).filter((c) => c.orderId === orderId && c.userId !== userId),
      };
    },
    { name: 'rbs-cart' },
  ),
);
