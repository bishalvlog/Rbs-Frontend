import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTranslation } from 'react-i18next';
import type { DashboardSummaryDto } from '@/api/types';
import { useFormatMoney } from '@/shared/components/Money';

/** Hourly sales, one series in the primary hue: recessive grid, rounded bar tops, hover tooltip, table fallback for screen readers. */
export function HourlyChart({ data }: { data: DashboardSummaryDto['hourly'] }) {
  const { t } = useTranslation();
  const money = useFormatMoney();
  const rows = data.map((d) => ({ hour: `${String(d.hour).padStart(2, '0')}:00`, amount: d.amount }));
  return (
    <figure>
      <div className="h-64" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 8, left: 8, bottom: 0 }} barCategoryGap={2}>
            <CartesianGrid vertical={false} stroke="#E2E8F0" />
            <XAxis dataKey="hour" tickLine={false} axisLine={false} tick={{ fill: '#475569', fontSize: 12 }} />
            <YAxis tickLine={false} axisLine={false} width={64} tick={{ fill: '#475569', fontSize: 12 }} tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
            <Tooltip cursor={{ fill: '#E3E9F1' }} formatter={(v) => [money(Number(v)), t('Sales')]} labelStyle={{ color: '#0F172A' }} />
            <Bar dataKey="amount" fill="#1E3A5F" radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>{t('Sales by hour')}</caption>
        <tbody>{rows.map((r) => <tr key={r.hour}><th>{r.hour}</th><td>{money(r.amount)}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}
