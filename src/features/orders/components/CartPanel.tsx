import type { ReactNode } from 'react';
import { MessageSquarePlus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { OrderDto, OrderItemDto } from '@/api/types';
import { Money } from '@/shared/components/Money';
import { QuantityStepper } from '@/shared/components/QuantityStepper';
import { StatusBadge } from '@/shared/components/StatusBadge';
import type { Rates } from '@/shared/lib/billCalc';
import { cn } from '@/shared/lib/cn';
import { formatQty } from '@/shared/lib/money';
import type { CartLine } from '@/stores/cartStore';
import { estimateCart, lineAmount } from '../cartTotals';

/** Add-ons under a line name, indented, each with its per-unit price (spans, so it can sit inside a button). */
export function ModifierList({
  modifiers,
  className,
}: {
  modifiers?: readonly { name: string; price: number }[];
  className?: string;
}) {
  if (!modifiers?.length) return null;
  return (
    <span className={cn('text-muted block ps-3 text-xs', className)}>
      {modifiers.map((m, n) => (
        <span key={n} className="flex gap-1">
          <span aria-hidden>+</span>
          <span className="truncate">{m.name}</span>
          {m.price !== 0 && <Money value={m.price} signed className="ms-auto" />}
        </span>
      ))}
    </span>
  );
}

interface Props {
  order: OrderDto;
  lines: CartLine[];
  rates: Rates | null;
  onQuantity: (line: CartLine, qty: number) => void;
  /** Opens the add-ons and note dialog for a line not yet sent. */
  onNote: (line: CartLine) => void;
  onRemove: (line: CartLine) => void;
  onVoid: (item: OrderItemDto) => void;
  actions: ReactNode;
  /** Ticket heading (order number, table, type) shown above the lines. */
  header?: ReactNode;
}

/** The cart: lines already sent (locked), lines on the server not yet sent, and new lines on this device. */
export function CartPanel({ order, lines, rates, onQuantity, onNote, onRemove, onVoid, actions, header }: Props) {
  const { t } = useTranslation();
  const sent = order.items.filter((i) => i.status !== 'Pending');
  const pending = order.items.filter((i) => i.status === 'Pending');
  const preview = rates ? estimateCart(order, lines, rates) : null;

  return (
    <div className="flex h-full flex-col">
      {header && <div className="px-5 pt-5">{header}</div>}
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
        {sent.length > 0 && (
          <section aria-labelledby="cart-sent">
            <h3 id="cart-sent" className="text-muted mb-1 text-xs font-semibold tracking-wide uppercase">
              {t('Sent to kitchen')}
            </h3>
            <ul className="divide-divider divide-y">
              {sent.map((i) => (
                <li key={i.orderItemId} className="flex items-center gap-2 py-2">
                  <div className={cn('min-w-0 flex-1', i.status === 'Void' && 'text-muted line-through')}>
                    <p className="truncate font-medium">
                      {formatQty(i.quantity)} × {i.name}
                    </p>
                    <ModifierList modifiers={i.modifiers} />
                    <p className="text-muted text-xs">
                      {i.kotNo && t('KOT {{no}}', { no: i.kotNo })}
                      {i.specialInstructions && ` · ${i.specialInstructions}`}
                      {i.voidReason && ` · ${i.voidReason}`}
                    </p>
                  </div>
                  <StatusBadge status={i.status} />
                  <Money value={i.lineTotal} className="w-20 text-right text-sm font-semibold" />
                  {i.status !== 'Void' && i.billedQuantity === 0 && i.orderItemId > 0 && (
                    <button
                      type="button"
                      onClick={() => onVoid(i)}
                      className="text-danger hover:bg-danger-tint tap-target"
                      aria-label={t('Void {{name}}', { name: i.name })}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
        {pending.length > 0 && (
          <section aria-labelledby="cart-pending">
            <h3 id="cart-pending" className="text-warning mb-1 text-xs font-semibold tracking-wide uppercase">
              {t('On the order, not sent')}
            </h3>
            <ul className="divide-divider divide-y">
              {pending.map((i) => (
                <li key={i.orderItemId} className="flex items-center gap-2 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate">
                      {formatQty(i.quantity)} × {i.name}
                    </p>
                    <ModifierList modifiers={i.modifiers} />
                  </div>
                  <Money value={i.lineTotal} className="text-sm" />
                  <button
                    type="button"
                    onClick={() => onVoid(i)}
                    className="text-danger hover:bg-danger-tint tap-target"
                    aria-label={t('Remove {{name}}', { name: i.name })}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section aria-labelledby="cart-new">
          <h3 id="cart-new" className="text-primary mb-1 text-xs font-semibold tracking-wide uppercase">
            {t('New, not sent')}
          </h3>
          {lines.length === 0 ? (
            <p className="border-border text-muted rounded-[14px] border-[1.5px] border-dashed px-4 py-8 text-center text-sm">
              {t('Tap menu items to add them.')}
            </p>
          ) : (
            <ul className="divide-divider divide-y">
              {lines.map((l) => (
                <li key={l.clientLineId} className="py-2">
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() => onNote(l)}
                      className="hover:bg-canvas rounded-input -mx-1 min-h-11 min-w-0 flex-1 px-1 text-start"
                      aria-label={t('Customise {{name}}', { name: l.name })}
                    >
                      <span className="block truncate font-medium">{l.name}</span>
                      <ModifierList modifiers={l.modifiers} />
                    </button>
                    <Money value={lineAmount(l)} className="pt-2.5 text-sm font-bold" />
                  </div>
                  <div className="mt-1 flex items-center gap-1">
                    <QuantityStepper
                      value={l.quantity}
                      onChange={(q) => onQuantity(l, q)}
                      label={t('Quantity of {{name}}', { name: l.name })}
                    />
                    <button
                      type="button"
                      onClick={() => onNote(l)}
                      className="text-muted hover:bg-canvas tap-target"
                      aria-label={t('Add note to {{name}}', { name: l.name })}
                    >
                      <MessageSquarePlus className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemove(l)}
                      className="text-danger hover:bg-danger-tint tap-target"
                      aria-label={t('Remove {{name}}', { name: l.name })}
                    >
                      <Trash2 className="size-4" />
                    </button>
                    {l.note && <span className="text-muted truncate text-xs italic">“{l.note}”</span>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <div className="border-divider space-y-2 border-t px-5 pt-4 pb-5 text-sm">
        {preview && rates && (
          <>
            <div className="flex justify-between">
              <span className="text-muted">{t('Subtotal')}</span>
              <Money value={preview.subTotal} />
            </div>
            <div className="flex justify-between">
              <span className="text-muted">
                {t('Service charge')} {formatQty(rates.serviceChargePct)}%
              </span>
              <Money value={preview.serviceCharge} />
            </div>
            <div className="flex justify-between">
              <span className="text-muted">
                {t('VAT')} {formatQty(rates.vatPct)}%
              </span>
              <Money value={preview.vat} />
            </div>
            <div className="border-border font-display flex justify-between border-t border-dashed pt-3 text-xl font-bold">
              <span>{t('Estimated total')}</span>
              <Money value={preview.grandTotal} />
            </div>
          </>
        )}
        <div className="grid gap-2 pt-2">{actions}</div>
      </div>
    </div>
  );
}
