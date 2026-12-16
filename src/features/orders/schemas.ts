import { MAX_LINE_QUANTITY } from '@/stores/cartStore';

/**
 * Limits from the order request validators (backend Features/Orders/OrderDtos.cs): AddItemsRequestValidator (41-54),
 * CancelOrderRequestValidator / VoidItemRequestValidator (66-74), OpenOrderRequestValidator (29-38).
 */
export const ORDER_LIMITS = {
  linesPerSend: 100,
  lineQuantity: MAX_LINE_QUANTITY,
  note: 200,
  reason: 200,
  orderNotes: 300,
  guestsMin: 1,
  guestsMax: 100,
} as const;

interface SendLine {
  quantity: number;
  note: string;
}

/**
 * What would stop POST /orders/{id}/items before it is sent: more than 100 lines at once, a quantity outside 1 to 999
 * (at most 2 decimals) or a note over 200 characters. Returns an i18n key, or null when the lines can be sent.
 * Availability (86) and prices are checked by the server.
 */
export function cartProblem(lines: readonly SendLine[]): string | null {
  if (lines.length > ORDER_LIMITS.linesPerSend) return 'Send at most 100 lines at a time';
  for (const l of lines) {
    if (
      !(l.quantity > 0) ||
      l.quantity > ORDER_LIMITS.lineQuantity ||
      Math.round(l.quantity * 100) !== l.quantity * 100
    )
      return 'Each quantity must be between 1 and 999';
    if (l.note.trim().length > ORDER_LIMITS.note) return 'A note may be at most 200 characters';
  }
  return null;
}
