import { useQuery } from '@tanstack/react-query';
import { BellRing, ReceiptText } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { qk } from '@/api/queryKeys';
import { Money } from '@/shared/components/Money';
import { PageHeader } from '@/shared/components/PageHeader';
import { showProblem } from '@/shared/components/ProblemToast';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Button } from '@/shared/components/ui/button';
import { Card, CardHeader } from '@/shared/components/ui/misc';
import { useHotkeys } from '@/shared/hooks';
import { cn } from '@/shared/lib/cn';
import { dec } from '@/shared/lib/decimal';
import { localTime } from '@/shared/lib/dates';
import { formatQty } from '@/shared/lib/money';
import { useOfflineStore } from '@/stores/offlineStore';
import { billingApi } from '../api';
import { SplitBillDialog, type SplitChoice } from '../components/SplitBillDialog';
import { useBillingQueue, useGenerateBills } from '../hooks';

/** Billing queue (cashier home): orders waiting for a bill and bills waiting for payment. */
export function Component() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const online = useOfflineStore((s) => s.online);
  const { awaiting, unpaid } = useBillingQueue();
  const [selected, setSelected] = useState<number | null>(null);
  const [splitting, setSplitting] = useState(false);
  const generate = useGenerateBills();
  const order = useQuery({
    queryKey: qk.orders.detail(selected ?? 0),
    queryFn: () => billingApi.order(selected!),
    enabled: !!selected,
  });

  const orders = [...(awaiting.data ?? [])].sort(
    (a, b) => Number(!!b.billRequestedAt) - Number(!!a.billRequestedAt) || a.orderedAt.localeCompare(b.orderedAt),
  );
  const o = order.data;
  const unsent = !!o?.items.some((i) => i.status === 'Pending');
  const billable = !!o?.items.some((i) => i.status !== 'Void' && i.status !== 'Pending');

  const confirm = async (choice: SplitChoice) => {
    // one generate per press: invoice numbers come from the server and must not be requested twice
    if (!o || generate.isPending) return;
    try {
      const bills = await generate.mutateAsync({ orderId: o.orderId, rowVersion: o.rowVersion, ...choice });
      setSplitting(false);
      setSelected(null);
      navigate(`/billing/${bills[0]!.billId}`);
    } catch (e) {
      showProblem(e);
    }
  };

  useHotkeys({ F4: () => o && billable && !unsent && setSplitting(true) });

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('Billing')}
        description={t('F2 new takeaway order · F4 generate bill · F8 pay · F9 print')}
      />
      <div className="pos:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] grid gap-4">
        <div className="space-y-4">
          <Card>
            <CardHeader title={t('Waiting for a bill')} />
            {awaiting.isLoading ? (
              <LoadingState rows={4} />
            ) : awaiting.error ? (
              <ErrorState problem={awaiting.error} onRetry={() => void awaiting.refetch()} />
            ) : orders.length === 0 ? (
              <EmptyState title={t('No open orders')} />
            ) : (
              <ul className="divide-divider divide-y" role="listbox" aria-label={t('Orders waiting for a bill')}>
                {orders.map((x) => (
                  <li key={x.orderId}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={selected === x.orderId}
                      onClick={() => setSelected(x.orderId)}
                      className={cn(
                        'flex min-h-14 w-full items-center justify-between gap-3 px-4 py-2 text-left',
                        selected === x.orderId ? 'bg-primary-tint' : 'hover:bg-canvas',
                      )}
                    >
                      <span>
                        <span className="font-semibold">
                          {x.tableNo ? t('Table {{no}}', { no: x.tableNo }) : t(x.orderType)}
                        </span>{' '}
                        · #{x.orderNo}
                        <span className="text-muted block text-xs">
                          {localTime(x.orderedAt)} · {x.waiterName ?? '—'} · {t('{{n}} items', { n: x.itemCount })}
                          {x.pendingItems > 0 && ` · ${t('{{n}} not sent', { n: x.pendingItems })}`}
                        </span>
                      </span>
                      <span className="flex items-center gap-2">
                        {x.billRequestedAt && (
                          <span className="bg-primary inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs text-white">
                            <BellRing className="size-3" aria-hidden />
                            {t('Requested')}
                          </span>
                        )}
                        <Money value={x.estimatedTotal} className="font-semibold" />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <CardHeader title={t('Waiting for payment')} />
            {unpaid.isLoading ? (
              <LoadingState rows={3} />
            ) : unpaid.error && !unpaid.data ? (
              <ErrorState problem={unpaid.error} onRetry={() => void unpaid.refetch()} />
            ) : !unpaid.data?.length ? (
              <p className="text-muted px-5 pb-5 text-sm">{t('No unpaid bills.')}</p>
            ) : (
              <ul className="divide-divider divide-y">
                {unpaid.data.map((b) => (
                  <li key={b.billId}>
                    <button
                      type="button"
                      onClick={() => navigate(`/billing/${b.billId}`)}
                      className="hover:bg-surface-muted flex min-h-14 w-full items-center justify-between gap-3 px-4 py-2 text-left"
                    >
                      <span>
                        <span className="font-semibold">{t('Invoice {{no}}', { no: b.invoiceNo })}</span>
                        <span className="text-muted block text-xs">
                          #{b.orderNo}
                          {b.tableNo && ` · ${t('Table {{no}}', { no: b.tableNo })}`} · {localTime(b.billDate)}
                        </span>
                      </span>
                      <span className="flex items-center gap-2">
                        <StatusBadge status={b.status} />
                        <Money value={dec(b.grandTotal).minus(b.paidAmount)} className="font-semibold" />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <Card className="self-start">
          <CardHeader
            title={
              o ? (o.tableNo ? t('Table {{no}}', { no: o.tableNo }) : t(o.orderType)) + ` · #${o.orderNo}` : t('Order')
            }
          />
          {!selected ? (
            <p className="text-muted p-6 text-center text-sm">{t('Pick an order to bill.')}</p>
          ) : order.isLoading ? (
            <LoadingState rows={4} />
          ) : !o ? (
            <ErrorState problem={order.error} onRetry={() => void order.refetch()} />
          ) : (
            <div className="px-5 pb-5">
              <ul className="divide-divider divide-y text-sm">
                {o.items
                  .filter((i) => i.status !== 'Void')
                  .map((i) => (
                    <li key={i.orderItemId} className="flex justify-between gap-2 py-2">
                      <span>
                        {formatQty(i.quantity)} × {i.name} {i.status === 'Pending' && <StatusBadge status="Pending" />}
                      </span>
                      <Money value={i.lineTotal} />
                    </li>
                  ))}
              </ul>
              {unsent && (
                <p className="rounded-input bg-warning-tint text-warning mt-3 p-3 text-sm">
                  {t('Some items were not sent to the kitchen. Send or remove them before billing.')}
                </p>
              )}
              <Button
                size="lg"
                className="mt-4 w-full"
                disabled={!billable || unsent || !online}
                onClick={() => setSplitting(true)}
              >
                <ReceiptText />
                {t('Generate bill')} · F4
              </Button>
            </div>
          )}
        </Card>
      </div>
      {splitting && o && (
        <SplitBillDialog
          order={o}
          busy={generate.isPending}
          onConfirm={(c) => void confirm(c)}
          onClose={() => setSplitting(false)}
        />
      )}
    </div>
  );
}
