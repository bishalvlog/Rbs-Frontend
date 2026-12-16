import type { ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { Money } from '@/shared/components/Money';
import { PageHeader } from '@/shared/components/PageHeader';
import { ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Card, CardHeader } from '@/shared/components/ui/misc';
import { dec } from '@/shared/lib/decimal';
import { formatBs, localTime, todayIso, toBs, validIsoDate } from '@/shared/lib/dates';
import { formatQty } from '@/shared/lib/money';
import { BarList } from '@/shared/components/BarList';
import { HourlyChart } from '../components/HourlyChart';
import { ItemSalesPie } from '../components/ItemSalesPie';
import { useDashboard } from '../hooks';

/** Manager dashboard (FR-RPT-01, FR-INV-04): KPI tiles, hourly sales, top items, payment split and low stock. */
export function Component() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  // an empty or hand-edited ?date= falls back to today instead of crashing the BS conversion (QA-10)
  const date = validIsoDate(params.get('date')) ?? todayIso();
  const q = useDashboard(date);
  const d = q.data;

  const change =
    d && d.yesterdaySales > 0
      ? dec(d.todaySales).minus(d.yesterdaySales).div(d.yesterdaySales).times(100).toDecimalPlaces(0).toNumber()
      : null;

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('Dashboard')}
        description={`${formatBs(toBs(`${date}T12:00:00Z`))} BS · ${date} AD`}
        actions={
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
            <Input
              type="date"
              aria-label={t('Date')}
              value={date}
              max={todayIso()}
              onChange={(e) => validIsoDate(e.target.value) && setParams({ date: e.target.value })}
              className="w-44"
            />
          </div>
        }
      />
      {q.isLoading ? (
        <LoadingState rows={6} />
      ) : q.error || !d ? (
        <ErrorState problem={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <div className="pos:grid-cols-4 grid grid-cols-2 gap-4">
            <Tile
              label={t('Sales')}
              value={<Money value={d.todaySales} />}
              note={
                change === null
                  ? undefined
                  : t('{{pct}}% vs the day before', { pct: change > 0 ? `+${change}` : change })
              }
            />
            <Tile label={t('Bills')} value={d.billCount} />
            <Tile label={t('Average bill')} value={<Money value={d.averageBill} />} />
            <Tile
              label={t('Open tables')}
              value={`${d.openTables} / ${d.totalTables}`}
              note={t('{{n}} open orders', { n: d.openOrders })}
            />
          </div>
          <div className="pos:grid-cols-[2fr_1fr] grid gap-4">
            <Card>
              <CardHeader title={t('Sales by hour')} />
              <div className="p-4">
                {d.hourly.length ? (
                  <HourlyChart data={d.hourly} />
                ) : (
                  <p className="text-muted text-sm">{t('No sales yet.')}</p>
                )}
              </div>
            </Card>
            <Card>
              <CardHeader title={t('Payment methods')} />
              <div className="p-4">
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
          </div>
          <Card>
            <CardHeader
              title={t('Item sales')}
              actions={
                <Link className="text-primary text-sm underline" to="/reports/item-sales">
                  {t('Item report')}
                </Link>
              }
            />
            <div className="p-4">
              <ItemSalesPie date={date} />
            </div>
          </Card>
          <div className="pos:grid-cols-2 grid gap-4">
            <Card>
              <CardHeader
                title={t('Top items')}
                actions={
                  <Link className="text-primary text-sm underline" to="/reports/item-sales">
                    {t('Item report')}
                  </Link>
                }
              />
              <div className="p-4">
                {d.topItems.length ? (
                  <BarList
                    valueLabel={t('Top items')}
                    rows={d.topItems.map((i) => ({
                      label: i.name,
                      value: i.amount,
                      note: `× ${formatQty(i.quantity)}`,
                    }))}
                  />
                ) : (
                  <p className="text-muted text-sm">{t('No sales yet.')}</p>
                )}
              </div>
            </Card>
            <Card>
              <CardHeader
                title={t('Low stock')}
                actions={
                  <Link className="text-primary text-sm underline" to="/inventory?low=1">
                    {t('Inventory')}
                  </Link>
                }
              />
              {d.lowStock.length === 0 ? (
                <p className="text-muted p-4 text-sm">{t('All items above their reorder level.')}</p>
              ) : (
                <ul className="divide-border divide-y">
                  {d.lowStock.map((s) => (
                    <li key={s.inventoryItemId} className="flex items-center justify-between px-4 py-2 text-sm">
                      <span className="flex items-center gap-2">
                        <AlertTriangle className="size-4 text-amber-600" aria-hidden />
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
        </>
      )}
    </div>
  );
}

function Tile({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <Card className="p-4">
      <p className="text-muted text-sm">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {note && <p className="text-muted mt-1 text-xs">{note}</p>}
    </Card>
  );
}
