import { BarChart3, ChefHat, LayoutGrid, Plus, ReceiptText, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useBills } from '@/features/billing';
import { useCurrentShift } from '@/features/shifts';
import { usePerm } from '@/shared/components/Can';
import { Money } from '@/shared/components/Money';
import { LoadingState } from '@/shared/components/StatusPages';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Button } from '@/shared/components/ui/button';
import { Card, CardHeader } from '@/shared/components/ui/misc';
import { Perm } from '@/shared/constants/permissions';
import { cn } from '@/shared/lib/cn';
import { dec } from '@/shared/lib/decimal';
import { formatBs, localTime, todayIso, toBs, TIME_ZONE } from '@/shared/lib/dates';
import { formatQty } from '@/shared/lib/money';
import { useAuthStore } from '@/stores/authStore';
import { useDashboard } from '../hooks';

/** Greeting by the hour in Kathmandu. */
function greetingKey(now: Date): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: TIME_ZONE }).format(now),
  );
  return hour < 12 ? 'Good morning, {{name}}' : hour < 17 ? 'Good afternoon, {{name}}' : 'Good evening, {{name}}';
}

/**
 * Home: the start of a shift for any role. Greeting, the cashier's shift, quick actions the user may open, recent
 * bills, today's totals and what needs attention, all from data the app already loads. Each part shows only with
 * its permission.
 */
export function Component() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user)!;
  const canReports = usePerm(Perm.ReportView);
  const canBills = usePerm(Perm.BillPrint);
  const canTables = usePerm(Perm.TableView);
  const canOrder = usePerm(Perm.OrderCreate);
  const canKitchen = usePerm(Perm.KotUpdate);
  const canShift = usePerm(Perm.ShiftManage);
  const today = todayIso();
  const summary = useDashboard(today, canReports);
  const s = summary.data;
  const unpaid = useBills({ status: 'Unpaid', from: today, to: today, page: 1, pageSize: 1 }, canBills);
  const firstName = user.displayName.split(/\s+/)[0] ?? '';

  const tiles: { to: string; icon: LucideIcon; title: string; note?: ReactNode; primary?: boolean; show: boolean }[] = [
    {
      to: canTables ? '/tables' : '/orders/new',
      icon: Plus,
      title: t('New order'),
      note: t('Dine-in, takeaway, delivery'),
      primary: true,
      show: canOrder,
    },
    {
      to: '/tables',
      icon: LayoutGrid,
      title: t('Tables'),
      note: s ? t('{{n}} of {{total}} in use', { n: s.openTables, total: s.totalTables }) : undefined,
      show: canTables,
    },
    { to: '/kitchen', icon: ChefHat, title: t('Kitchen'), note: t('Live tickets'), show: canKitchen },
    {
      to: '/bills',
      icon: ReceiptText,
      title: t('Bills'),
      note: canBills && unpaid.data ? t('{{n}} unpaid', { n: unpaid.data.total }) : undefined,
      show: canBills,
    },
    {
      to: canShift ? '/shifts' : '/reports',
      icon: BarChart3,
      title: t('Day-end report'),
      note: t('Sales, VAT, cash'),
      show: canShift || canReports,
    },
  ];

  const cash = s?.paymentSplit.find((p) => p.method === 'Cash')?.amount ?? 0;
  const digital = s
    ? s.paymentSplit.filter((p) => p.method !== 'Cash').reduce((sum, p) => sum.plus(p.amount), dec(0))
    : dec(0);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-muted text-sm">
            {formatBs(toBs(`${today}T12:00:00Z`))} BS · {today} AD
          </p>
          <h1 className="font-display mt-1 text-[32px] leading-tight font-semibold tracking-tight">
            {t(greetingKey(new Date()), { name: firstName })}
          </h1>
        </div>
        {canShift && <ShiftCard />}
      </header>

      <nav aria-label={t('Quick actions')} className="tablet:grid-cols-3 pos:grid-cols-5 grid grid-cols-2 gap-4">
        {tiles
          .filter((x) => x.show)
          .map((x) => (
            <Link
              key={x.title}
              to={x.to}
              className={cn(
                'shadow-card rounded-card flex min-h-36 flex-col justify-between gap-6 p-5 transition-colors',
                x.primary ? 'bg-primary hover:bg-primary-hover text-white' : 'hover:bg-surface-muted bg-white',
              )}
            >
              <x.icon className={cn('size-6', x.primary ? 'text-white' : 'text-primary')} aria-hidden />
              <span>
                <span className="font-display block text-lg font-semibold">{x.title}</span>
                {x.note && (
                  <span className={cn('block text-[13px]', x.primary ? 'text-white' : 'text-muted')}>{x.note}</span>
                )}
              </span>
            </Link>
          ))}
      </nav>

      <div className="pos:grid-cols-[2fr_1fr] grid gap-4">
        {canBills ? <RecentBills /> : <div />}
        <div className="space-y-4">
          {canReports && (
            <section
              aria-label={t("Today's totals")}
              className="bg-sidebar text-sidebar-ink rounded-card grid grid-cols-2 gap-x-4 gap-y-5 p-6"
            >
              {summary.isLoading ? (
                <p className="text-sidebar-muted col-span-2 text-sm">{t('Loading')}</p>
              ) : s ? (
                <>
                  <Total label={t('Sales today')} value={<Money value={s.todaySales} />} />
                  <Total label={t('Bills')} value={s.billCount} />
                  <Total label={t('Cash payments')} value={<Money value={cash} />} />
                  <Total label={t('Digital payments')} value={<Money value={digital} />} />
                </>
              ) : (
                <p className="text-sidebar-muted col-span-2 text-sm">{t('Totals could not be loaded.')}</p>
              )}
            </section>
          )}
          <Card>
            <CardHeader title={t('Needs attention')} />
            <ul className="space-y-3 px-5 pb-5 text-sm">
              {canBills && !!unpaid.data?.total && (
                <Attention tone="warning" to="/bills?status=Unpaid">
                  <strong>{t('{{n}} unpaid', { n: unpaid.data.total })}</strong> {t('bills today')}
                </Attention>
              )}
              {s?.lowStock.slice(0, 4).map((l) => (
                <Attention key={l.inventoryItemId} tone="danger" to="/inventory?low=1">
                  <strong>{l.name}</strong>{' '}
                  {t('is down to {{qty}} {{unit}}', { qty: formatQty(l.currentStock), unit: l.unit })}
                </Attention>
              ))}
              {!unpaid.data?.total && !s?.lowStock.length && (
                <li className="text-muted">{t('Nothing needs attention.')}</li>
              )}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Total({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <div className="text-sidebar-muted text-xs">{label}</div>
      <div className="font-display mt-1 text-[26px] leading-tight font-semibold text-white tabular-nums">{value}</div>
    </div>
  );
}

function Attention({ tone, to, children }: { tone: 'warning' | 'danger'; to: string; children: ReactNode }) {
  return (
    <li className="flex gap-2.5">
      <span
        className={cn('mt-1.5 size-2 shrink-0 rounded-full', tone === 'danger' ? 'bg-danger' : 'bg-accent')}
        aria-hidden
      />
      <Link to={to} className="hover:underline">
        {children}
      </Link>
    </li>
  );
}

/** The signed-in cashier's shift: open since when, opening cash, and the way to close or open it. */
function ShiftCard() {
  const { t } = useTranslation();
  const shift = useCurrentShift();
  if (shift.isLoading) return null;
  const open = shift.data;
  return (
    <div className="shadow-card rounded-card flex items-center gap-4 bg-white px-4 py-3">
      <span className={cn('size-2.5 rounded-full', open ? 'bg-success' : 'bg-accent')} aria-hidden />
      <div className="text-sm">
        <div className="font-semibold">{open ? t('Shift open') : t('No open shift')}</div>
        {open && (
          <div className="text-muted text-xs">
            {t('Since {{time}}', { time: localTime(open.openedAt) })} · {t('opening cash')}{' '}
            <Money value={open.openingCash} />
          </div>
        )}
      </div>
      <Button asChild size="sm" variant={open ? 'secondary' : 'primary'}>
        <Link to="/shifts">{open ? t('Close shift') : t('Open shift')}</Link>
      </Button>
    </div>
  );
}

/** Today's latest bills. */
function RecentBills() {
  const { t } = useTranslation();
  const today = todayIso();
  const bills = useBills({ from: today, to: today, page: 1, pageSize: 6 });
  return (
    <Card className="overflow-hidden">
      <CardHeader
        title={t('Recent bills')}
        actions={
          <Link to="/bills" className="text-primary text-sm font-semibold">
            {t('View all')} →
          </Link>
        }
      />
      {bills.isLoading ? (
        <LoadingState rows={4} />
      ) : !bills.data?.items.length ? (
        <p className="text-muted px-5 pb-5 text-sm">{t('No bills yet today.')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="data-table min-w-[560px]">
            <thead>
              <tr>
                <th scope="col">{t('Bill')}</th>
                <th scope="col">{t('Table / order')}</th>
                <th scope="col">{t('Time')}</th>
                <th scope="col">{t('Amount')}</th>
                <th scope="col">{t('Status')}</th>
              </tr>
            </thead>
            <tbody>
              {bills.data.items.map((b) => (
                <tr key={b.billId}>
                  <th scope="row" className="font-semibold">
                    {b.invoiceNo}
                  </th>
                  <td>{b.tableNo ? t('Table {{no}}', { no: b.tableNo }) : `#${b.orderNo}`}</td>
                  <td>{localTime(b.billDate)}</td>
                  <td className="font-semibold">
                    <Money value={b.grandTotal} />
                  </td>
                  <td>
                    <StatusBadge status={b.status} />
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
