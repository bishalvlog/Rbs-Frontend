import { useTranslation } from 'react-i18next';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { ReportResult } from '@/api/types';
import { BarList } from '@/shared/components/BarList';
import { useFormatMoney } from '@/shared/components/Money';

const asNumber = (v: unknown) => (typeof v === 'number' ? v : Number(v) || 0);

/**
 * The report's own chart columns (chartLabelKey, chartValueKey) drawn as one navy series:
 * vertical bars over time for dated reports, the top ten as a ranked bar list otherwise.
 */
export function ReportChart({ report }: { report: ReportResult }) {
  const { t } = useTranslation();
  const money = useFormatMoney();
  const labelKey = report.chartLabelKey;
  const valueKey = report.chartValueKey;
  if (!labelKey || !valueKey || !report.rows.length) return null;
  const valueLabel = report.columns.find((c) => c.key === valueKey)?.label ?? valueKey;
  const rows = report.rows.map((r) => ({ label: String(r[labelKey] ?? ''), value: asNumber(r[valueKey]) }));

  if (labelKey === 'date') {
    return (
      <figure>
        <figcaption className="mb-2 text-sm font-medium">{t(valueLabel)}</figcaption>
        <div className="h-64" aria-hidden>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 8, left: 8, bottom: 0 }} barCategoryGap={2}>
              <CartesianGrid vertical={false} stroke="var(--color-divider)" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
                tickFormatter={(v: string) => v.slice(5)}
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
                formatter={(v) => [money(Number(v)), t(valueLabel)]}
              />
              <Bar dataKey="value" fill="var(--color-sidebar-raised)" radius={[4, 4, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </figure>
    );
  }
  const sums = new Map<string, number>();
  for (const r of rows) sums.set(r.label, (sums.get(r.label) ?? 0) + r.value);
  const top = [...sums]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 10);
  return (
    <figure>
      <figcaption className="mb-2 text-sm font-medium">
        {t('Top 10 by {{measure}}', { measure: t(valueLabel).toLowerCase() })}
      </figcaption>
      <BarList rows={top} valueLabel={t(valueLabel)} />
    </figure>
  );
}
