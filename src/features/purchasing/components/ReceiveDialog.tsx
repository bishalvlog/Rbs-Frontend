import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PurchaseOrderDto } from '@/api/types';
import { Money } from '@/shared/components/Money';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/shared/components/ui/dialog';
import { Input, Label } from '@/shared/components/ui/input';
import { dec, round2 } from '@/shared/lib/decimal';
import { formatQty } from '@/shared/lib/money';
import { useReceiveGoods } from '../hooks';

/** Goods receipt (FR-PUR-03): partial quantities allowed; stock and average cost update on save. */
export function ReceiveDialog({ po, onClose }: { po: PurchaseOrderDto; onClose: () => void }) {
  const { t } = useTranslation();
  const receive = useReceiveGoods();
  const open = po.items.filter((i) => i.quantity > i.receivedQuantity);
  const [rows, setRows] = useState(() =>
    Object.fromEntries(
      open.map((i) => [
        i.poItemId,
        { qty: String(dec(i.quantity).minus(i.receivedQuantity).toNumber()), cost: String(i.unitCost) },
      ]),
    ),
  );
  const [invoiceNo, setInvoiceNo] = useState(po.supplierInvoiceNo ?? '');
  const [vat, setVat] = useState('');

  const errors = open.map((i) => {
    const r = rows[i.poItemId]!;
    const q = Number(r.qty);
    const due = i.quantity - i.receivedQuantity;
    if (r.qty === '' || !Number.isFinite(q) || q < 0) return t('Enter a quantity of 0 or more');
    if (q > due + 1e-9) return t('Only {{due}} {{unit}} is still due', { due: formatQty(due), unit: i.unit });
    if (r.cost === '' || !(Number(r.cost) >= 0)) return t('Enter the unit cost');
    return null;
  });
  const total = open.reduce((s, i) => {
    const r = rows[i.poItemId]!;
    return s.plus(dec(Number(r.qty) || 0).times(Number(r.cost) || 0));
  }, dec(0));
  const anyQty = open.some((i) => Number(rows[i.poItemId]!.qty) > 0);
  const vatValid = vat === '' || Number(vat) >= 0;
  const valid = errors.every((e) => !e) && anyQty && vatValid && invoiceNo.length <= 30;

  const submit = async () => {
    try {
      await receive.mutateAsync({
        id: po.purchaseOrderId,
        body: {
          lines: open.map((i) => ({
            poItemId: i.poItemId,
            quantity: Number(rows[i.poItemId]!.qty),
            unitCost: Number(rows[i.poItemId]!.cost),
          })),
          supplierInvoiceNo: invoiceNo.trim() || null,
          vatAmount: vat === '' ? null : Number(vat),
        },
      });
      notify.success(t('Goods received and stock updated'));
      onClose();
    } catch (e) {
      showProblem(e);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="xl" title={t('Receive goods for {{no}}', { no: po.poNo })}>
        <table className="w-full text-sm">
          <thead className="text-muted">
            <tr className="border-border border-b">
              <th scope="col" className="p-2 text-start font-medium">
                {t('Item')}
              </th>
              <th scope="col" className="p-2 text-end font-medium">
                {t('Ordered')}
              </th>
              <th scope="col" className="p-2 text-end font-medium">
                {t('Received so far')}
              </th>
              <th scope="col" className="w-36 p-2 text-start font-medium">
                {t('Receiving now')}
              </th>
              <th scope="col" className="w-36 p-2 text-start font-medium">
                {t('Unit cost')}
              </th>
            </tr>
          </thead>
          <tbody>
            {open.map((i, idx) => (
              <tr key={i.poItemId} className="border-border border-b align-top">
                <td className="p-2">
                  {i.itemName}
                  {errors[idx] && (
                    <p className="text-danger text-xs" role="alert">
                      {errors[idx]}
                    </p>
                  )}
                </td>
                <td className="p-2 text-end tabular-nums">
                  {formatQty(i.quantity)} {i.unit}
                </td>
                <td className="p-2 text-end tabular-nums">{formatQty(i.receivedQuantity)}</td>
                <td className="p-2">
                  <Input
                    aria-label={t('Quantity of {{item}} received', { item: i.itemName })}
                    aria-invalid={!!errors[idx] || undefined}
                    type="number"
                    min="0"
                    step="0.001"
                    inputMode="decimal"
                    value={rows[i.poItemId]!.qty}
                    onChange={(e) =>
                      setRows((r) => ({ ...r, [i.poItemId]: { ...r[i.poItemId]!, qty: e.target.value } }))
                    }
                  />
                </td>
                <td className="p-2">
                  <Input
                    aria-label={t('Unit cost of {{item}}', { item: i.itemName })}
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={rows[i.poItemId]!.cost}
                    onChange={(e) =>
                      setRows((r) => ({ ...r, [i.poItemId]: { ...r[i.poItemId]!, cost: e.target.value } }))
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="tablet:grid-cols-3 mt-4 grid gap-3">
          <div className="space-y-1">
            <Label htmlFor="rcv-inv">{t('Supplier invoice no.')}</Label>
            <Input id="rcv-inv" maxLength={30} value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="rcv-vat">{t('Input VAT on the invoice (Rs)')}</Label>
            <Input
              id="rcv-vat"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              aria-invalid={!vatValid || undefined}
              value={vat}
              onChange={(e) => setVat(e.target.value)}
            />
          </div>
          <div className="self-end text-end text-sm">
            {t('Goods value')}: <Money value={round2(total).toNumber()} className="text-lg font-semibold" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button disabled={!valid} loading={receive.isPending} onClick={() => void submit()}>
            {t('Receive goods')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
