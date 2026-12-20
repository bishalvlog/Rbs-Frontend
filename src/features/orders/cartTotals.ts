import type { OrderDto } from '@/api/types';
import { previewBill, type BillPreview, type Rates } from '@/shared/lib/billCalc';
import { dec, type D } from '@/shared/lib/decimal';
import type { CartLine } from '@/stores/cartStore';

/** Per-unit add-on total of a line. */
export const modifiersTotal = (mods: readonly { price: number }[] | undefined): D =>
  (mods ?? []).reduce((s, m) => s.plus(m.price), dec(0));

/** Per-unit price of a line: base price plus its add-ons. */
export const unitTotal = (l: Pick<CartLine, 'unitPrice'> & { modifiers?: readonly { price: number }[] }): D =>
  dec(l.unitPrice).plus(modifiersTotal(l.modifiers));

/**
 * A new cart line's amount, (base + add-ons) x quantity, in decimals (no floating-point money). Add-ons follow the
 * item's service charge and VAT flags, so they are part of the line amount the bill preview taxes.
 */
export const lineAmount = (
  l: Pick<CartLine, 'unitPrice' | 'quantity'> & { modifiers?: readonly { price: number }[] },
): D => unitTotal(l).times(l.quantity);

/** Total quantity of the given lines (Send KOT shows the new lines; the phone cart button shows everything). */
export const totalQuantity = (lines: { quantity: number }[]): D => lines.reduce((s, l) => s.plus(l.quantity), dec(0));

/** Lines on the order that still count: everything except voided items. */
export const liveItems = (order: OrderDto) => order.items.filter((i) => i.status !== 'Void');

/**
 * Estimated bill for the order plus the new cart lines, the same figure everywhere the cart total is shown.
 * Known gap (QA-2): the backend strips VAT from VAT-inclusive prices before billing (BillingService.NewLine, ExcludeVat),
 * but neither MenuItemDto nor OrderItemDto says whether an item's tax is inclusive, so inclusive items are over-estimated
 * here. Needs `isTaxInclusive: boolean` on MenuItemDto and OrderItemDto.
 */
export function estimateCart(order: OrderDto, lines: CartLine[], rates: Rates): BillPreview {
  return previewBill(
    [
      ...liveItems(order).map((i) => ({
        amount: i.lineTotal,
        serviceChargeable: i.isServiceChargeable,
        vatable: i.taxId != null,
      })),
      ...lines.map((l) => ({ amount: lineAmount(l), serviceChargeable: l.serviceChargeable, vatable: l.vatable })),
    ],
    0,
    rates,
  );
}
