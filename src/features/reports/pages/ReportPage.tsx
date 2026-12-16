import { FileSpreadsheet, FileText } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, Navigate, useParams, useSearchParams } from 'react-router';
import type { ReportResult } from '@/api/types';
import { applyReportLayout, useLayoutSettings } from '@/features/settings';
import { DateRangePicker } from '@/shared/components/DateRangePicker';
import { Money } from '@/shared/components/Money';
import { PageHeader } from '@/shared/components/PageHeader';
import { showProblem } from '@/shared/components/ProblemToast';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { Button } from '@/shared/components/ui/button';
import { Card } from '@/shared/components/ui/misc';
import { cn } from '@/shared/lib/cn';
import { bsMonthKey, todayIso, validIsoDate } from '@/shared/lib/dates';
import { formatQty } from '@/shared/lib/money';
import { reportFilter, reportsApi, type ReportParams } from '../api';
import { BsMonthPicker } from '../components/BsMonthPicker';
import { ReportChart } from '../components/ReportChart';
import { useReport, useReportCatalog } from '../hooks';

type Column = ReportResult['columns'][number];

function Cell({ column, value }: { column: Column; value: unknown }) {
  if (value === null || value === undefined || value === '') return <span className="text-muted">—</span>;
  if (column.type === 'money') return <Money value={Number(value)} />;
  if (column.type === 'number') return <span className="tabular-nums">{formatQty(Number(value))}</span>;
  return <>{String(value)}</>;
}

function TotalCell({ column, value }: { column: Column; value: unknown }) {
  const { t } = useTranslation();
  return value === 'Total' ? <>{t('Total')}</> : <Cell column={column} value={value} />;
}

/** Reports (FR-RPT-01 to 05): pick a report, filter by dates or BS month, see a chart and table, export PDF or Excel. */
export function Component() {
  const { t } = useTranslation();
  const { reportKey } = useParams();
  const [params, setParams] = useSearchParams();
  const catalog = useReportCatalog();
  const layout = useLayoutSettings();
  // the list follows the saved report layout; a hidden report still opens by URL (hiding is presentational)
  const list = applyReportLayout(catalog.data, layout.data?.reports);
  const [exporting, setExporting] = useState<'pdf' | 'xlsx' | null>(null);
  const key = reportKey ?? '';
  const mode = reportFilter(key);
  const today = todayIso();
  const query: ReportParams =
    // empty or malformed values in the URL (a cleared date input) fall back to today, not to an empty filter
    mode === 'month'
      ? { month: /^\d{4}-\d{2}$/.test(params.get('month') ?? '') ? params.get('month')! : bsMonthKey(new Date()) }
      : mode === 'range'
        ? { from: validIsoDate(params.get('from')) ?? today, to: validIsoDate(params.get('to')) ?? today }
        : {};
  const known = !!catalog.data && key in catalog.data;
  const report = useReport(key, query, known);

  if (!reportKey) {
    // /reports opens the first report of the list (the sidebar links here); without a catalog, the daily sales
    if (catalog.error) return <Navigate to="/reports/daily-sales" replace />;
    if (!catalog.data || layout.isLoading) return <LoadingState />;
    return <Navigate to={`/reports/${list[0]?.key ?? Object.keys(catalog.data)[0] ?? 'daily-sales'}`} replace />;
  }
  const customTitle = layout.data?.reports.find((r) => r.key === key)?.label?.trim();

  const runExport = async (format: 'pdf' | 'xlsx') => {
    setExporting(format);
    try {
      await reportsApi.export(key, format, query);
    } catch (e) {
      showProblem(e);
    } finally {
      setExporting(null);
    }
  };

  const data = report.data;
  return (
    <div className="pos:grid-cols-[16rem_1fr] grid gap-4">
      <nav aria-label={t('Reports')}>
        <Card className="p-2">
          <ul className="space-y-1">
            {list.map((r) => (
              <li key={r.key}>
                <NavLink
                  to={`/reports/${r.key}`}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-11 items-center rounded-[6px] px-3 text-sm',
                      isActive ? 'bg-primary-tint text-primary font-medium' : 'hover:bg-canvas',
                    )
                  }
                >
                  {r.customLabel ?? t(r.title)}
                </NavLink>
              </li>
            ))}
          </ul>
        </Card>
      </nav>
      <div className="min-w-0 space-y-4">
        <PageHeader
          title={catalog.data?.[key] ? customTitle || t(catalog.data[key]) : t('Reports')}
          description={data ? `${data.outletName} · ${data.periodLabel}` : undefined}
          actions={
            <>
              <Button
                variant="secondary"
                disabled={!data}
                loading={exporting === 'pdf'}
                onClick={() => void runExport('pdf')}
              >
                <FileText />
                PDF
              </Button>
              <Button
                variant="secondary"
                disabled={!data}
                loading={exporting === 'xlsx'}
                onClick={() => void runExport('xlsx')}
              >
                <FileSpreadsheet />
                Excel
              </Button>
            </>
          }
        />
        {mode === 'range' && (
          <DateRangePicker
            value={{ from: query.from!, to: query.to! }}
            onChange={(r) => setParams({ from: r.from, to: r.to })}
          />
        )}
        {mode === 'month' && <BsMonthPicker value={query.month!} onChange={(month) => setParams({ month })} />}

        {catalog.isSuccess && !known ? (
          <EmptyState title={t('This report does not exist')} />
        ) : report.isLoading || catalog.isLoading ? (
          <LoadingState />
        ) : report.error ? (
          <ErrorState problem={report.error} onRetry={() => void report.refetch()} />
        ) : !data?.rows.length ? (
          <EmptyState title={t('No data for this period')} />
        ) : (
          <>
            {data.chartLabelKey && (
              <Card className="p-4">
                <ReportChart report={data} />
              </Card>
            )}
            <Card className="overflow-x-auto p-0">
              <table className={cn('w-full text-sm', report.isFetching && 'opacity-60')}>
                <caption className="sr-only">{data.title}</caption>
                <thead>
                  <tr className="border-border text-muted border-b">
                    {data.columns.map((c) => (
                      <th
                        key={c.key}
                        scope="col"
                        className={cn(
                          'p-3 font-medium whitespace-nowrap',
                          c.type === 'money' || c.type === 'number' ? 'text-end' : 'text-start',
                        )}
                      >
                        {t(c.label)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((r, i) => (
                    <tr key={i} className="border-border border-b last:border-0">
                      {data.columns.map((c) => (
                        <td
                          key={c.key}
                          className={cn('p-3', c.type === 'money' || c.type === 'number' ? 'text-end' : 'text-start')}
                        >
                          <Cell column={c} value={r[c.key]} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
                {data.totals && (
                  <tfoot>
                    <tr className="border-ink border-t-2 font-semibold">
                      {data.columns.map((c, i) => (
                        <td
                          key={c.key}
                          className={cn('p-3', c.type === 'money' || c.type === 'number' ? 'text-end' : 'text-start')}
                        >
                          {i === 0 && data.totals?.[c.key] === undefined ? (
                            t('Total')
                          ) : (
                            <TotalCell column={c} value={data.totals?.[c.key]} />
                          )}
                        </td>
                      ))}
                    </tr>
                  </tfoot>
                )}
              </table>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
