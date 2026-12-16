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

interface Props {
  order: OrderDto;
  lines: CartLine[];
  rates: Rates | null;
  onQuantity: (line: CartLine, qty: number) => void;
  onNote: (line: CartLine) => void;
  onRemove: (line: CartLine) => void;
  onVoid: (item: OrderItemDto) => void;
  actions: ReactNode;
}

/** The cart: lines already sent (locked), lines on the server not yet sent, and new lines on this device. */
export function CartPanel({ order, lines, rates, onQuantity, onNote, onRemove, onVoid, actions }: Props) {
  const { t } = useTranslation();
  const sent = order.items.filter((i) => i.status !== 'Pending');
  const pending = order.items.filter((i) => i.status === 'Pending');
  const preview = rates ? estimateCart(order, lines, rates) : null;

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto p-3">
        {sent.length > 0 && (
          <section aria-labelledby="cart-sent">
            <h3 id="cart-sent" className="text-muted mb-1 text-xs font-semibold uppercase">
              {t('Sent to kitchen')}
            </h3>
            <ul className="divide-border divide-y">
              {sent.map((i) => (
                <li key={i.orderItemId} className="flex items-center gap-2 py-2">
                  <div className={cn('min-w-0 flex-1', i.status === 'Void' && 'text-muted line-through')}>
                    <p className="truncate font-medium">
                      {formatQty(i.quantity)} × {i.name}
                    </p>
                    <p className="text-muted text-xs">
                      {i.kotNo && t('KOT {{no}}', { no: i.kotNo })}
                      {i.specialInstructions && ` · ${i.specialInstructions}`}
                      {i.voidReason && ` · ${i.voidReason}`}
                    </p>
                  </div>
                  <StatusBadge status={i.status} />
                  <Money value={i.lineTotal} className="w-20 text-right text-sm" />
                  {i.status !== 'Void' && i.billedQuantity === 0 && i.orderItemId > 0 && (
                    <button
                      type="button"
                      onClick={() => onVoid(i)}
                      className="text-danger hover:bg-danger-tint grid size-11 place-items-center rounded-[6px]"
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
            <h3 id="cart-pending" className="mb-1 text-xs font-semibold text-amber-700 uppercase">
              {t('On the order, not sent')}
            </h3>
            <ul className="divide-border divide-y">
              {pending.map((i) => (
                <li key={i.orderItemId} className="flex items-center gap-2 py-2">
                  <p className="min-w-0 flex-1 truncate">
                    {formatQty(i.quantity)} × {i.name}
                  </p>
                  <Money value={i.lineTotal} className="text-sm" />
                  <button
                    type="button"
                    onClick={() => onVoid(i)}
                    className="text-danger hover:bg-danger-tint grid size-11 place-items-center rounded-[6px]"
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
          <h3 id="cart-new" className="text-primary mb-1 text-xs font-semibold uppercase">
            {t('New, not sent')}
          </h3>
          {lines.length === 0 ? (
            <p className="border-border text-muted rounded-[6px] border border-dashed p-4 text-center text-sm">
              {t('Tap menu items to add them.')}
            </p>
          ) : (
            <ul className="divide-border divide-y">
              {lines.map((l) => (
                <li key={l.clientLineId} className="py-2">
                  <div className="flex items-center gap-2">
                    <p className="min-w-0 flex-1 truncate font-medium">{l.name}</p>
                    <Money value={lineAmount(l)} className="text-sm" />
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
                      className="text-muted hover:bg-canvas grid size-11 place-items-center rounded-[6px]"
                      aria-label={t('Add note to {{name}}', { name: l.name })}
                    >
                      <MessageSquarePlus className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemove(l)}
                      className="text-danger hover:bg-danger-tint grid size-11 place-items-center rounded-[6px]"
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
      <div className="border-border bg-canvas space-y-1 border-t p-3 text-sm">
        {preview && (
          <>
            <div className="flex justify-between">
              <span>{t('Subtotal')}</span>
              <Money value={preview.subTotal} />
            </div>
            <div className="text-muted flex justify-between">
              <span>{t('Service charge')}</span>
              <Money value={preview.serviceCharge} />
            </div>
            <div className="text-muted flex justify-between">
              <span>{t('VAT')}</span>
              <Money value={preview.vat} />
            </div>
            <div className="flex justify-between text-base font-semibold">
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
