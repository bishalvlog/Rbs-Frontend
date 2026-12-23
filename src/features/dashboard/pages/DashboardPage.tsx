import { AlertTriangle, Plus, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { useOrders } from '@/features/orders';
import { BarList } from '@/shared/components/BarList';
import { usePerm } from '@/shared/components/Can';
import { DateInput } from '@/shared/components/DateInput';
import { Money } from '@/shared/components/Money';
import { ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Button } from '@/shared/components/ui/button';
import { StatCard } from '@/shared/components/ui/display';
import { Badge, Card, CardHeader } from '@/shared/components/ui/misc';
import { Perm } from '@/shared/constants/permissions';
import { dec } from '@/shared/lib/decimal';
import { formatBs, localTime, todayIso, toBs, validIsoDate } from '@/shared/lib/dates';
import { formatQty } from '@/shared/lib/money';
import { useAuthStore } from '@/stores/authStore';
import { HourlyChart } from '../components/HourlyChart';
import { ItemSalesPie } from '../components/ItemSalesPie';
import { useDashboard } from '../hooks';

/**
 * Manager dashboard (FR-RPT-01, FR-INV-04) in the Rasoi layout: greeting and date, KPI cards, sales by hour beside the
 * top dishes, payment split, item sales, low stock and the live (open) orders. The API reports one business day, so
 * the design's Today / Week / Month switch is replaced by the date picker.
 */
export function Component() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const canOrder = usePerm(Perm.OrderCreate);
  // an empty or hand-edited ?date= falls back to today instead of crashing the BS conversion (QA-10)
  const date = validIsoDate(params.get('date')) ?? todayIso();
  const q = useDashboard(date);
  const d = q.data;

  const change =
    d && d.yesterdaySales > 0
      ? dec(d.todaySales).minus(d.yesterdaySales).div(d.yesterdaySales).times(100).toDecimalPlaces(0).toNumber()
      : null;
  const firstName = user?.displayName.split(/\s+/)[0] ?? '';

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-muted text-sm">
            {formatBs(toBs(`${date}T12:00:00Z`))} BS · {date} AD
          </p>
          <h1 className="font-display mt-1 text-[32px] leading-tight font-semibold tracking-tight">
            {t('Namaste, {{name}}', { name: firstName })}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {q.dataUpdatedAt > 0 && (
            <span className="text-muted text-xs" aria-live="polite">
              {t('Updated {{time}}', { time: localTime(new Date(q.dataUpdatedAt)) })}
            </span>
          )}
          <Button
            variant="secondary"
            onClick={() => void q.refetch()}
            disabled={q.isFetching}
            aria-label={t('Refresh')}
          >
            <RefreshCw className={q.isFetching ? 'animate-spin' : undefined} aria-hidden />
            <span className="tablet:inline hidden">{t('Refresh')}</span>
          </Button>
          <DateInput
            aria-label={t('Date')}
            value={date}
            max={todayIso()}
            clearable={false}
            onChange={(v) => validIsoDate(v) && setParams({ date: v })}
            className="w-48"
          />
          {canOrder && (
            <Button asChild>
              <Link to="/tables">
                <Plus />
                {t('New order')}
              </Link>
            </Button>
          )}
        </div>
      </header>
      {q.isLoading ? (
        <LoadingState rows={6} />
      ) : q.error || !d ? (
        <ErrorState problem={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <section aria-label={t('Key figures')} className="pos:grid-cols-3 grid grid-cols-2 gap-4">
            <StatCard
              label={t('Revenue')}
              value={<Money value={d.todaySales} />}
              tone={change === null ? 'muted' : change < 0 ? 'danger' : 'success'}
              note={
                change === null
                  ? undefined
                  : `${change < 0 ? '▼' : '▲'} ${t('{{pct}}% vs the day before', { pct: Math.abs(change) })}`
              }
            />
            <StatCard label={t('Bills')} value={d.billCount} />
            <StatCard label={t('Avg. bill')} value={<Money value={d.averageBill} />} />
            <StatCard
              label={t('Tables in use')}
              value={`${d.openTables} / ${d.totalTables}`}
              note={t('{{n}} open orders', { n: d.openOrders })}
            />
            <StatCard
              label={t('Total sales')}
              value={<Money value={d.totalSales} />}
              note={date === todayIso() ? t('All time') : t('Up to this date')}
            />
            <StatCard label={t('Active employees')} value={d.activeEmployees} />
          </section>
          <div className="pos:grid-cols-[2fr_1fr] grid gap-4">
            <Card>
              <CardHeader title={t('Sales by hour')} />
              <div className="px-5 pb-5">
                {d.hourly.length ? (
                  <HourlyChart data={d.hourly} />
                ) : (
                  <p className="text-muted text-sm">{t('No sales yet.')}</p>
                )}
              </div>
            </Card>
            <Card>
              <CardHeader
                title={t('Top dishes')}
                actions={
                  <Link className="text-primary text-sm font-semibold" to="/reports/item-sales">
                    {t('Item report')} →
                  </Link>
                }
              />
              <div className="px-5 pb-5">
                {d.topItems.length ? (
                  <BarList
                    valueLabel={t('Top dishes')}
                    rows={d.topItems.map((i) => ({
                      label: i.name,
                      value: i.amount,
                      note: t('{{n}} sold', { n: formatQty(i.quantity) }),
                    }))}
                  />
                ) : (
                  <p className="text-muted text-sm">{t('No sales yet.')}</p>
                )}
              </div>
            </Card>
          </div>
          {canOrder && <LiveOrders />}
          <div className="pos:grid-cols-2 grid gap-4">
            <Card>
              <CardHeader title={t('Payment methods')} />
              <div className="px-5 pb-5">
                {d.paymentSplit.length ? (
                  <BarList
                    valueLabel={t('Payment methods')}
                    rows={d.paymentSplit.map((p) => ({ label: t(p.method), value: p.amount }))}
                  />
                ) : (
                  <p className="text-muted text-sm">{t('No payments yet.')}</p>
                )}
              </div>
            </Card>
            <Card>
              <CardHeader
                title={t('Low stock')}
                actions={
                  <Link className="text-primary text-sm font-semibold" to="/inventory?low=1">
                    {t('Inventory')} →
                  </Link>
                }
              />
              {d.lowStock.length === 0 ? (
                <p className="text-muted px-5 pb-5 text-sm">{t('All items above their reorder level.')}</p>
              ) : (
                <ul className="divide-divider divide-y px-5 pb-2">
                  {d.lowStock.map((s) => (
                    <li key={s.inventoryItemId} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                      <span className="flex items-center gap-2">
                        <AlertTriangle className="text-warning size-4" aria-hidden />
                        {s.name}
                      </span>
                      <span className="tabular-nums">
                        {formatQty(s.currentStock)} {s.unit}{' '}
                        <span className="text-muted">
                          / {t('reorder at')} {formatQty(s.reorderLevel)}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
          <Card>
            <CardHeader title={t('Item sales')} />
            <div className="px-5 pb-5">
              <ItemSalesPie date={date} />
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

/** Open orders right now (any table or type), newest first, with their estimated totals. */
function LiveOrders() {
  const { t } = useTranslation();
  const orders = useOrders({ status: 'Open' });
  const list = [...(orders.data ?? [])].sort((a, b) => b.orderedAt.localeCompare(a.orderedAt)).slice(0, 8);
  return (
    <Card className="overflow-hidden">
      <CardHeader
        title={t('Live orders')}
        actions={
          <Link className="text-primary text-sm font-semibold" to="/kitchen">
            {t('Open kitchen view')} →
          </Link>
        }
      />
      {orders.isLoading ? (
        <LoadingState rows={3} />
      ) : orders.error ? (
        <ErrorState problem={orders.error} onRetry={() => void orders.refetch()} />
      ) : list.length === 0 ? (
        <p className="text-muted px-5 pb-5 text-sm">{t('No open orders right now.')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="data-table min-w-[680px]">
            <thead>
              <tr>
                <th scope="col">{t('Order')}</th>
                <th scope="col">{t('Table')}</th>
                <th scope="col">{t('Items')}</th>
                <th scope="col">{t('Server')}</th>
                <th scope="col">{t('Total')}</th>
                <th scope="col">{t('Status')}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((o) => (
                <tr key={o.orderId}>
                  <th scope="row" className="font-semibold">
                    <Link to={`/orders/${o.orderId}`} className="hover:underline">
                      #{o.orderNo}
                    </Link>
                  </th>
                  <td>
                    {o.tableNo ? t('Table {{no}}', { no: o.tableNo }) : t(o.orderType)}
                    {o.tableNo && ` · ${o.guestCount === 1 ? t('1 guest') : t('{{n}} guests', { n: o.guestCount })}`}
                  </td>
                  <td>{t('{{n}} items', { n: o.itemCount })}</td>
                  <td>{o.waiterName ?? '—'}</td>
                  <td className="font-semibold">
                    <Money value={o.estimatedTotal} />
                  </td>
                  <td>
                    {o.billRequestedAt ? (
                      <Badge tone="warning">{t('Bill requested')}</Badge>
                    ) : o.pendingItems > 0 ? (
                      <Badge tone="neutral">{t('{{n}} not sent', { n: o.pendingItems })}</Badge>
                    ) : (
                      <StatusBadge status={o.status} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
