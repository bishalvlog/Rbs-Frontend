import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { OrderDto } from '@/api/types';
import { Money } from '@/shared/components/Money';
import { QuantityStepper } from '@/shared/components/QuantityStepper';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/shared/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { splitEqually } from '@/shared/lib/billCalc';
import { cn } from '@/shared/lib/cn';
import { dec, round2 } from '@/shared/lib/decimal';
import { formatQty } from '@/shared/lib/money';
import type { SplitMode } from '../api';

export interface SplitChoice {
  mode: SplitMode;
  ways?: number;
  groups?: { orderItemId: number; quantity: number }[][];
}

/**
 * Split bill (FR-BIL-04): one bill, equal split 2 to 10 ways (leftover paisa on the last bill, gap I6),
 * or by item: each unit of each line is placed in a bill column (tap a bill column to move the line there).
 */
export function SplitBillDialog({
  order,
  busy,
  onConfirm,
  onClose,
}: {
  order: OrderDto;
  busy: boolean;
  onConfirm: (c: SplitChoice) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const lines = order.items.filter(
    (i) => i.status !== 'Void' && i.status !== 'Pending' && i.quantity > i.billedQuantity,
  );
  // unitPrice is the base price; add-ons are charged per unit on top (modifiersTotal)
  const unitOf = (orderItemId: number) => {
    const l = lines.find((x) => x.orderItemId === orderItemId)!;
    return dec(l.unitPrice).plus(l.modifiersTotal ?? 0);
  };
  // What is left to bill, as BillingService.BuildGroups prices it: the whole line total, or the unbilled quantity at the
  // unit price (a line partly billed on a split bill that is still live, after another split bill was voided)
  const subtotal = lines.reduce((s, i) => {
    const left = i.quantity - i.billedQuantity;
    return s.plus(left === i.quantity ? dec(i.lineTotal) : round2(unitOf(i.orderItemId).times(left)));
  }, dec(0));
  const [ways, setWays] = useState(2);
  const [bills, setBills] = useState(2);
  /** assignment[orderItemId] = quantity per bill column */
  const [assign, setAssign] = useState<Record<number, number[]>>(() =>
    Object.fromEntries(lines.map((l) => [l.orderItemId, [l.quantity - l.billedQuantity, ...Array<number>(9).fill(0)]])),
  );
  const [selected, setSelected] = useState<number | null>(null);

  const moveOne = (itemId: number, to: number) =>
    setAssign((a) => {
      const q = [...a[itemId]!];
      const from = q.findIndex((v, i) => v > 0 && i !== to);
      if (from < 0) return a;
      q[from]! -= 1;
      q[to]! += 1;
      return { ...a, [itemId]: q };
    });

  const groups = Array.from({ length: bills }, (_, b) =>
    lines
      .map((l) => ({ orderItemId: l.orderItemId, quantity: assign[l.orderItemId]![b]! }))
      .filter((x) => x.quantity > 0),
  );
  const unplaced = lines.some((l) => assign[l.orderItemId]!.slice(bills).some((v) => v > 0));
  // GenerateBillRequestValidator: 2 to 10 bills, each with at least one item; BillingService: something left to bill
  const nothing = lines.length === 0;
  const byItemValid = !nothing && !unplaced && groups.every((g) => g.length > 0);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="xl" title={t('Generate bill')} description={t('Order #{{no}}', { no: order.orderNo })}>
        <Tabs defaultValue="single">
          <TabsList>
            <TabsTrigger value="single">{t('One bill')}</TabsTrigger>
            <TabsTrigger value="equal">{t('Split equally')}</TabsTrigger>
            <TabsTrigger value="items">{t('Split by item')}</TabsTrigger>
          </TabsList>
          <TabsContent value="single">
            <p className="text-sm">
              {t('One bill for the whole order.')} <Money value={subtotal} className="font-semibold" />{' '}
              {t('before discounts, service charge and VAT.')}
            </p>
            <DialogFooter>
              <Button size="lg" loading={busy} disabled={nothing} onClick={() => onConfirm({ mode: 'Single' })}>
                {t('Generate bill')} · F4
              </Button>
            </DialogFooter>
          </TabsContent>
          <TabsContent value="equal">
            <div className="flex items-center gap-4">
              <span className="text-sm">{t('Number of bills')}</span>
              <QuantityStepper value={ways} onChange={setWays} min={2} max={10} label={t('Number of bills')} />
            </div>
            <ul className="tablet:grid-cols-5 mt-3 grid grid-cols-2 gap-2">
              {splitEqually(subtotal, ways).map((p, i) => (
                <li key={i} className="border-border rounded-input border p-2 text-sm">
                  {t('Bill {{n}}', { n: i + 1 })}
                  <Money value={p} className="block font-semibold" />
                </li>
              ))}
            </ul>
            <p className="text-muted mt-2 text-xs">
              {t('Each line is shared equally; any leftover paisa goes on the last bill.')}
            </p>
            <DialogFooter>
              <Button
                size="lg"
                loading={busy}
                disabled={nothing || ways < 2 || ways > 10}
                onClick={() => onConfirm({ mode: 'Equal', ways })}
              >
                {t('Generate {{n}} bills', { n: ways })}
              </Button>
            </DialogFooter>
          </TabsContent>
          <TabsContent value="items">
            <div className="mb-3 flex items-center gap-4">
              <span className="text-sm">{t('Number of bills')}</span>
              <QuantityStepper value={bills} onChange={setBills} min={2} max={10} label={t('Number of bills')} />
              <span className="text-muted text-xs">
                {t('Pick a line, then tap the bill it goes to. Each tap moves one unit.')}
              </span>
            </div>
            <div
              className="grid gap-3"
              style={{ gridTemplateColumns: `minmax(180px,1.2fr) repeat(${bills}, minmax(110px,1fr))` }}
            >
              <div className="text-muted text-xs font-semibold uppercase">{t('Item')}</div>
              {Array.from({ length: bills }, (_, b) => (
                <div key={b} className="text-muted text-xs font-semibold uppercase">
                  {t('Bill {{n}}', { n: b + 1 })} ·{' '}
                  <Money value={groups[b]!.reduce((s, g) => s.plus(unitOf(g.orderItemId).times(g.quantity)), dec(0))} />
                </div>
              ))}
              {lines.map((l) => (
                <div key={l.orderItemId} className="contents">
                  <button
                    type="button"
                    onClick={() => setSelected(l.orderItemId)}
                    aria-pressed={selected === l.orderItemId}
                    className={cn(
                      'rounded-input border px-2 py-2 text-left text-sm',
                      selected === l.orderItemId ? 'border-primary bg-primary-tint' : 'border-border',
                    )}
                  >
                    {formatQty(l.quantity - l.billedQuantity)} × {l.name}
                  </button>
                  {Array.from({ length: bills }, (_, b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => moveOne(l.orderItemId, b)}
                      className={cn(
                        'rounded-input min-h-11 border border-dashed text-sm tabular-nums',
                        assign[l.orderItemId]![b]! > 0
                          ? 'border-primary bg-primary-tint font-semibold'
                          : 'border-border text-muted',
                      )}
                      aria-label={t('Move one {{name}} to bill {{n}}', { name: l.name, n: b + 1 })}
                    >
                      {assign[l.orderItemId]![b] || '–'}
                    </button>
                  ))}
                </div>
              ))}
            </div>
            {!byItemValid && (
              <p className="text-danger mt-2 text-sm">{t('Place every item and give each bill at least one item.')}</p>
            )}
            <DialogFooter>
              <Button
                size="lg"
                disabled={!byItemValid}
                loading={busy}
                onClick={() => onConfirm({ mode: 'ByItem', groups })}
              >
                {t('Generate {{n}} bills', { n: bills })}
              </Button>
            </DialogFooter>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
