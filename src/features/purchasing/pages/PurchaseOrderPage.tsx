import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, PackageCheck, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import type { PurchaseOrderDto } from '@/api/types';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { DualDate } from '@/shared/components/DualDate';
import { DateField } from '@/shared/components/DateInput';
import { FormField, FormGrid } from '@/shared/components/FormField';
import { Money } from '@/shared/components/Money';
import { PageHeader } from '@/shared/components/PageHeader';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { Button } from '@/shared/components/ui/button';
import { Input, Select } from '@/shared/components/ui/input';
import { Card } from '@/shared/components/ui/misc';
import { todayIso } from '@/shared/lib/dates';
import { dec, round2 } from '@/shared/lib/decimal';
import { applyServerErrors } from '@/shared/lib/formErrors';
import { formatQty } from '@/shared/lib/money';
import { ReceiveDialog } from '../components/ReceiveDialog';
import { usePoAction, usePurchaseOrder, useSavePurchaseOrder, useStockList, useSuppliers } from '../hooks';
import { purchaseOrderSchema, type PurchaseOrderForm } from '../schemas';

/** One purchase order: edit while Draft, then place, receive (partially), close short or cancel (FR-PUR-02, 03). */
export function Component() {
  const param = useParams().id;
  const id = param === 'new' ? 0 : Number(param);
  const po = usePurchaseOrder(id);
  if (id === 0) return <PoEditor />;
  if (po.isLoading) return <LoadingState />;
  if (po.error || !po.data) return <ErrorState problem={po.error} onRetry={() => void po.refetch()} />;
  return po.data.status === 'Draft' ? <PoEditor po={po.data} key={po.data.purchaseOrderId} /> : <PoView po={po.data} />;
}

function BackLink() {
  const { t } = useTranslation();
  return (
    <Button variant="link" asChild className="px-0">
      <Link to="/purchasing/orders">
        <ArrowLeft />
        {t('Back to purchase orders')}
      </Link>
    </Button>
  );
}

function PoEditor({ po }: { po?: PurchaseOrderDto }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const suppliers = useSuppliers();
  const stock = useStockList();
  const save = useSavePurchaseOrder();
  const action = usePoAction();
  const [cancelOpen, setCancelOpen] = useState(false);
  const form = useForm<PurchaseOrderForm>({
    resolver: zodResolver(purchaseOrderSchema),
    defaultValues: {
      supplierId: po?.supplierId ?? 0,
      orderDate: po?.orderDate ?? todayIso(),
      expectedDate: po?.expectedDate ?? '',
      items: po?.items.map((i) => ({
        inventoryItemId: i.inventoryItemId,
        quantity: i.quantity,
        unitCost: i.unitCost,
      })) ?? [{ inventoryItemId: 0, quantity: Number.NaN, unitCost: Number.NaN }],
    },
  });
  const lines = useFieldArray({ control: form.control, name: 'items' });
  const e = form.formState.errors;
  const msg = (m?: string) => (m ? t(m) : undefined);
  const watched = form.watch('items');
  const total = watched.reduce((s, l) => s.plus(dec(Number(l.quantity) || 0).times(Number(l.unitCost) || 0)), dec(0));
  const byId = new Map((stock.data ?? []).map((s) => [s.inventoryItemId, s]));

  const submit = (placeOrder: boolean) =>
    form.handleSubmit(async (v) => {
      try {
        const saved = await save.mutateAsync({
          id: po?.purchaseOrderId,
          body: { ...v, expectedDate: v.expectedDate || null, placeOrder },
        });
        notify.success(placeOrder ? t('Purchase order placed') : t('Draft saved'));
        if (!po) navigate(`/purchasing/orders/${saved.purchaseOrderId}`, { replace: true });
      } catch (err) {
        applyServerErrors(form, err);
      }
    });

  return (
    <div className="max-w-5xl space-y-4">
      <BackLink />
      <PageHeader
        title={po ? t('Purchase order {{no}}', { no: po.poNo }) : t('New purchase order')}
        actions={po && <StatusBadge status={po.status} />}
      />
      <Card className="p-4">
        <FormGrid className="tablet:grid-cols-3">
          <FormField label={t('Supplier')} error={msg(e.supplierId?.message)}>
            <Select {...form.register('supplierId', { valueAsNumber: true })}>
              <option value={0}>{t('Choose…')}</option>
              {(suppliers.data ?? [])
                .filter((s) => s.isActive || s.supplierId === po?.supplierId)
                .map((s) => (
                  <option key={s.supplierId} value={s.supplierId}>
                    {s.name}
                  </option>
                ))}
            </Select>
          </FormField>
          <FormField label={t('Order date')} error={msg(e.orderDate?.message)}>
            <DateField control={form.control} name="orderDate" clearable={false} />
          </FormField>
          <FormField label={t('Expected delivery')} error={msg(e.expectedDate?.message)}>
            <DateField control={form.control} name="expectedDate" />
          </FormField>
        </FormGrid>
      </Card>
      <Card className="p-0">
        <table className="w-full text-sm">
          <thead className="text-muted">
            <tr className="border-border border-b">
              <th scope="col" className="p-3 text-start font-medium">
                {t('Item')}
              </th>
              <th scope="col" className="w-40 p-3 text-start font-medium">
                {t('Quantity')}
              </th>
              <th scope="col" className="w-40 p-3 text-start font-medium">
                {t('Unit cost')}
              </th>
              <th scope="col" className="w-32 p-3 text-end font-medium">
                {t('Line total')}
              </th>
              <th scope="col" className="w-12 p-3">
                <span className="sr-only">{t('Remove')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.fields.map((f, i) => {
              const le = e.items?.[i];
              const line = watched[i];
              const item = byId.get(Number(line?.inventoryItemId));
              return (
                <tr key={f.id} className="border-border border-b align-top">
                  <td className="p-2">
                    <Select
                      aria-label={t('Item on line {{n}}', { n: i + 1 })}
                      aria-invalid={!!le?.inventoryItemId || undefined}
                      {...form.register(`items.${i}.inventoryItemId`, {
                        valueAsNumber: true,
                        onChange: (ev: { target: { value: string } }) => {
                          const s = byId.get(Number(ev.target.value));
                          if (s && !(Number(form.getValues(`items.${i}.unitCost`)) > 0))
                            form.setValue(`items.${i}.unitCost`, s.averageCost);
                        },
                      })}
                    >
                      <option value={0}>{t('Choose…')}</option>
                      {(stock.data ?? []).map((s) => (
                        <option key={s.inventoryItemId} value={s.inventoryItemId}>
                          {s.name} ({s.unit})
                        </option>
                      ))}
                    </Select>
                    {le?.inventoryItemId && (
                      <p className="text-danger text-xs" role="alert">
                        {msg(le.inventoryItemId.message)}
                      </p>
                    )}
                  </td>
                  <td className="p-2">
                    <div className="flex items-center gap-2">
                      <Input
                        aria-label={t('Quantity on line {{n}}', { n: i + 1 })}
                        aria-invalid={!!le?.quantity || undefined}
                        type="number"
                        min="0"
                        step="0.001"
                        inputMode="decimal"
                        {...form.register(`items.${i}.quantity`, { valueAsNumber: true })}
                      />
                      <span className="text-muted">{item?.unit}</span>
                    </div>
                    {le?.quantity && (
                      <p className="text-danger text-xs" role="alert">
                        {msg(le.quantity.message)}
                      </p>
                    )}
                  </td>
                  <td className="p-2">
                    <Input
                      aria-label={t('Unit cost on line {{n}}', { n: i + 1 })}
                      aria-invalid={!!le?.unitCost || undefined}
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      {...form.register(`items.${i}.unitCost`, { valueAsNumber: true })}
                    />
                    {le?.unitCost && (
                      <p className="text-danger text-xs" role="alert">
                        {msg(le.unitCost.message)}
                      </p>
                    )}
                  </td>
                  <td className="p-2 text-end">
                    <Money
                      value={round2(dec(Number(line?.quantity) || 0).times(Number(line?.unitCost) || 0)).toNumber()}
                    />
                  </td>
                  <td className="p-2">
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={t('Remove line {{n}}', { n: i + 1 })}
                      disabled={lines.fields.length === 1}
                      onClick={() => lines.remove(i)}
                    >
                      <Trash2 />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="flex items-center justify-between p-3">
          <Button
            variant="secondary"
            onClick={() => lines.append({ inventoryItemId: 0, quantity: Number.NaN, unitCost: Number.NaN })}
          >
            <Plus />
            {t('Add line')}
          </Button>
          <div className="text-sm">
            {t('Total')}: <Money value={round2(total).toNumber()} className="text-lg font-semibold" />
          </div>
        </div>
        {(e.items?.message || e.items?.root?.message) && (
          <p className="text-danger px-3 pb-3 text-sm" role="alert">
            {msg(e.items.message ?? e.items.root?.message)}
          </p>
        )}
      </Card>
      <div className="flex flex-wrap justify-end gap-2">
        {po && (
          <Button variant="danger-outline" onClick={() => setCancelOpen(true)}>
            {t('Cancel order')}
          </Button>
        )}
        <Button
          variant="secondary"
          loading={save.isPending && !save.variables?.body.placeOrder}
          onClick={() => void submit(false)()}
        >
          {t('Save draft')}
        </Button>
        <Button loading={save.isPending && !!save.variables?.body.placeOrder} onClick={() => void submit(true)()}>
          {t('Place order')}
        </Button>
      </div>
      {po && (
        <ConfirmDialog
          open={cancelOpen}
          onOpenChange={setCancelOpen}
          title={t('Cancel this purchase order?')}
          confirmLabel={t('Cancel order')}
          danger
          onConfirm={async () => {
            try {
              await action.mutateAsync({ id: po.purchaseOrderId, action: 'cancel' });
              notify.success(t('Purchase order cancelled'));
            } catch (err) {
              showProblem(err);
              throw err;
            }
          }}
        />
      )}
    </div>
  );
}

function PoView({ po }: { po: PurchaseOrderDto }) {
  const { t } = useTranslation();
  const action = usePoAction();
  const [receiving, setReceiving] = useState(false);
  const [confirm, setConfirm] = useState<'cancel' | 'close' | null>(null);
  const canReceive = po.status === 'Ordered' || po.status === 'PartiallyReceived';

  const run = async (a: 'cancel' | 'close') => {
    try {
      await action.mutateAsync({ id: po.purchaseOrderId, action: a });
      notify.success(a === 'cancel' ? t('Purchase order cancelled') : t('Purchase order closed'));
    } catch (err) {
      showProblem(err);
      throw err;
    }
  };

  return (
    <div className="max-w-5xl space-y-4">
      <BackLink />
      <PageHeader
        title={t('Purchase order {{no}}', { no: po.poNo })}
        description={po.supplierName}
        actions={
          <>
            {po.status === 'Ordered' && (
              <Button variant="danger-outline" onClick={() => setConfirm('cancel')}>
                {t('Cancel order')}
              </Button>
            )}
            {po.status === 'PartiallyReceived' && (
              <Button variant="secondary" onClick={() => setConfirm('close')}>
                {t('Close short')}
              </Button>
            )}
            {canReceive && (
              <Button onClick={() => setReceiving(true)}>
                <PackageCheck />
                {t('Receive goods')}
              </Button>
            )}
          </>
        }
      />
      <Card className="tablet:grid-cols-5 grid gap-4 p-4 text-sm">
        <div>
          <div className="text-muted">{t('Status')}</div>
          <StatusBadge status={po.status} />
        </div>
        <div>
          <div className="text-muted">{t('Order date')}</div>
          <DualDate value={po.orderDate} />
        </div>
        <div>
          <div className="text-muted">{t('Expected')}</div>
          <DualDate value={po.expectedDate} />
        </div>
        <div>
          <div className="text-muted">{t('Received')}</div>
          <DualDate value={po.receivedDate} />
        </div>
        <div>
          <div className="text-muted">{t('Supplier invoice')}</div>
          {po.supplierInvoiceNo ?? '—'}
        </div>
      </Card>
      <Card className="p-0">
        <table className="w-full text-sm">
          <thead className="text-muted">
            <tr className="border-border border-b">
              <th scope="col" className="p-3 text-start font-medium">
                {t('Item')}
              </th>
              <th scope="col" className="p-3 text-end font-medium">
                {t('Ordered')}
              </th>
              <th scope="col" className="p-3 text-end font-medium">
                {t('Received')}
              </th>
              <th scope="col" className="p-3 text-end font-medium">
                {t('Unit cost')}
              </th>
              <th scope="col" className="p-3 text-end font-medium">
                {t('Line total')}
              </th>
            </tr>
          </thead>
          <tbody>
            {po.items.map((i) => (
              <tr key={i.poItemId} className="border-border border-b">
                <td className="p-3">{i.itemName}</td>
                <td className="p-3 text-end tabular-nums">
                  {formatQty(i.quantity)} {i.unit}
                </td>
                <td className="p-3 text-end tabular-nums">{formatQty(i.receivedQuantity)}</td>
                <td className="p-3 text-end">
                  <Money value={i.unitCost} />
                </td>
                <td className="p-3 text-end">
                  <Money value={i.lineTotal} />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={4} className="text-muted p-3 text-end">
                {t('Input VAT')}
              </td>
              <td className="p-3 text-end">
                <Money value={po.vatAmount} />
              </td>
            </tr>
            <tr>
              <td colSpan={4} className="p-3 text-end font-medium">
                {t('Total')}
              </td>
              <td className="p-3 text-end font-semibold">
                <Money value={po.totalAmount} />
              </td>
            </tr>
          </tfoot>
        </table>
      </Card>
      {receiving && <ReceiveDialog po={po} onClose={() => setReceiving(false)} />}
      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={
          confirm === 'cancel'
            ? t('Cancel this purchase order?')
            : t('Close this order without the remaining quantities?')
        }
        confirmLabel={confirm === 'cancel' ? t('Cancel order') : t('Close short')}
        danger={confirm === 'cancel'}
        onConfirm={() => (confirm ? run(confirm) : undefined)}
      />
    </div>
  );
}
