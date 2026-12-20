import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { format, subDays } from 'date-fns';
import { useReport } from '@/features/reports';
import { useFormatMoney } from '@/shared/components/Money';
import { ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { Tabs, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { bsMonthRange, calendarDate, toBs } from '@/shared/lib/dates';
import { formatQty } from '@/shared/lib/money';

export type ItemSalesPeriod = 'daily' | 'weekly' | 'monthly';

/**
 * Categorical slots 1-5 of the validated reference palette (adjacent pairs pass CVD and normal-vision checks),
 * then a neutral gray for "Other". Slots 2-5 sit under 3:1 on white, so every slice is also named in the list.
 */
const SLICE_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac'];
const OTHER_COLOR = '#94a3b8';
const MAX_SLICES = 6;

const asNumber = (v: unknown) => (typeof v === 'number' ? v : Number(v) || 0);
const iso = (d: Date) => format(d, 'yyyy-MM-dd');

/** The date range each tab covers, ending on the dashboard's date: the day, the last 7 days, or the BS month so far. */
export function periodRange(period: ItemSalesPeriod, date: string): { from: string; to: string } {
  if (period === 'daily') return { from: date, to: date };
  if (period === 'weekly') return { from: iso(subDays(calendarDate(date), 6)), to: date };
  const bs = toBs(`${date}T12:00:00Z`);
  return { from: bsMonthRange(bs.year, bs.month).from, to: date };
}

interface Slice {
  name: string;
  quantity: number;
  amount: number;
  color: string;
}

/** Items ranked by quantity sold; past five, the rest fold into one "Other" slice so the pie stays readable. */
export function toSlices(rows: Record<string, unknown>[], otherLabel: string): Slice[] {
  const byName = new Map<string, { quantity: number; amount: number }>();
  for (const r of rows) {
    const name = String(r.item ?? '');
    const prev = byName.get(name) ?? { quantity: 0, amount: 0 };
    byName.set(name, { quantity: prev.quantity + asNumber(r.quantity), amount: prev.amount + asNumber(r.net) });
  }
  const ranked = [...byName]
    .map(([name, v]) => ({ name, ...v }))
    .filter((r) => r.quantity > 0)
    .sort((a, b) => b.quantity - a.quantity);
  const head = ranked.length <= MAX_SLICES ? ranked : ranked.slice(0, MAX_SLICES - 1);
  const slices: Slice[] = head.map((r, i) => ({ ...r, color: SLICE_COLORS[i] ?? OTHER_COLOR }));
  const tail = ranked.slice(head.length);
  if (tail.length)
    slices.push({
      name: otherLabel,
      quantity: tail.reduce((s, r) => s + r.quantity, 0),
      amount: tail.reduce((s, r) => s + r.amount, 0),
      color: OTHER_COLOR,
    });
  return slices;
}

/** Dashboard card: which food items sold, by number sold, for the day, the week or the month. */
export function ItemSalesPie({ date }: { date: string }) {
  const { t } = useTranslation();
  const money = useFormatMoney();
  const [period, setPeriod] = useState<ItemSalesPeriod>('daily');
  const range = periodRange(period, date);
  const q = useReport('item-sales', range, true);

  const slices = q.data ? toSlices(q.data.rows, t('Other items')) : [];
  const totalQty = slices.reduce((s, x) => s + x.quantity, 0);
  const share = (n: number) => (totalQty ? Math.round((n / totalQty) * 100) : 0);

  return (
    <div className="space-y-3">
      <Tabs value={period} onValueChange={(v) => setPeriod(v as ItemSalesPeriod)}>
        <TabsList aria-label={t('Period')}>
          <TabsTrigger value="daily">{t('Daily')}</TabsTrigger>
          <TabsTrigger value="weekly">{t('Weekly')}</TabsTrigger>
          <TabsTrigger value="monthly">{t('Monthly')}</TabsTrigger>
        </TabsList>
      </Tabs>
      <p className="text-muted text-xs">{range.from === range.to ? range.from : `${range.from} – ${range.to}`}</p>

      {q.isLoading ? (
        <LoadingState rows={3} />
      ) : q.error ? (
        <ErrorState problem={q.error} onRetry={() => void q.refetch()} />
      ) : slices.length === 0 ? (
        <p className="text-muted text-sm">{t('No sales yet.')}</p>
      ) : (
        <figure className="tablet:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] grid items-center gap-4">
          <div className="relative h-64" aria-hidden>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="quantity"
                  nameKey="name"
                  innerRadius="58%"
                  outerRadius="92%"
                  startAngle={90}
                  endAngle={-270}
                  stroke="#ffffff"
                  strokeWidth={2}
                  isAnimationActive={false}
                >
                  {slices.map((s) => (
                    <Cell key={s.name} fill={s.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v, name) => [`${formatQty(Number(v))} ${t('sold')} · ${share(Number(v))}%`, String(name)]}
                  labelStyle={{ color: 'var(--color-ink)' }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-semibold tabular-nums">{formatQty(totalQty)}</span>
              <span className="text-muted text-xs">{t('items sold')}</span>
            </div>
          </div>
          <figcaption>
            <ul className="divide-border divide-y text-sm" aria-label={t('Item sales')}>
              {slices.map((s) => (
                <li key={s.name} className="flex items-center gap-3 py-2">
                  <span className="size-3 shrink-0 rounded-sm" style={{ background: s.color }} aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{s.name}</span>
                  <span className="tabular-nums">
                    {formatQty(s.quantity)} <span className="text-muted">· {share(s.quantity)}%</span>
                  </span>
                  <span className="w-28 text-right font-medium tabular-nums">{money(s.amount)}</span>
                </li>
              ))}
            </ul>
          </figcaption>
        </figure>
      )}
    </div>
  );
}
