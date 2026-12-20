import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTranslation } from 'react-i18next';
import type { DashboardSummaryDto } from '@/api/types';
import { useFormatMoney } from '@/shared/components/Money';

/** Hourly sales in dark green with the peak hour in the accent orange: recessive grid, rounded bar tops, hover tooltip, table fallback for screen readers. */
export function HourlyChart({ data }: { data: DashboardSummaryDto['hourly'] }) {
  const { t } = useTranslation();
  const money = useFormatMoney();
  const rows = data.map((d) => ({ hour: `${String(d.hour).padStart(2, '0')}:00`, amount: d.amount }));
  const peak = rows.reduce((m, r) => Math.max(m, r.amount), 0);
  return (
    <figure>
      <div className="h-64" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 8, left: 8, bottom: 0 }} barCategoryGap={2}>
            <CartesianGrid vertical={false} stroke="var(--color-divider)" />
            <XAxis
              dataKey="hour"
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={64}
              tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
              tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
            />
            <Tooltip
              cursor={{ fill: 'var(--color-primary-tint)' }}
              formatter={(v) => [money(Number(v)), t('Sales')]}
              labelStyle={{ color: 'var(--color-ink)' }}
            />
            <Bar dataKey="amount" radius={[6, 6, 0, 0]} maxBarSize={32}>
              {rows.map((r) => (
                <Cell
                  key={r.hour}
                  fill={peak > 0 && r.amount === peak ? 'var(--color-accent)' : 'var(--color-sidebar-raised)'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>{t('Sales by hour')}</caption>
        <tbody>
          {rows.map((r) => (
            <tr key={r.hour}>
              <th>{r.hour}</th>
              <td>{money(r.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
