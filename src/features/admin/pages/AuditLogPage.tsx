import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { AuditLogDto } from '@/api/types';
import { DataTable } from '@/shared/components/DataTable';
import { DateRangePicker } from '@/shared/components/DateRangePicker';
import { PageHeader } from '@/shared/components/PageHeader';
import { SearchBox } from '@/shared/components/SearchBox';
import { Select } from '@/shared/components/ui/input';
import { localDateTime } from '@/shared/lib/dates';
import { useAuditFacets, useAuditLogs } from '../hooks';

function pretty(json?: string | null) {
  if (!json) return '—';
  try {
    return JSON.stringify(JSON.parse(json), null, 2);
  } catch {
    return json;
  }
}

/** Audit log (NFR-SEC-04): append-only record of sensitive actions with who approved them; rows expand to old and new values. */
export function Component() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const facets = useAuditFacets();
  const filter = {
    from: params.get('from') || undefined,
    to: params.get('to') || undefined,
    user: params.get('user') || undefined,
    action: params.get('action') || undefined,
    entity: params.get('entity') || undefined,
    page: Number(params.get('page') ?? 1),
    pageSize: 50,
  };
  const logs = useAuditLogs(filter);
  const update = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries({ page: '1', ...patch })) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next);
  };

  return (
    <div>
      <PageHeader title={t('Audit log')} />
      <DataTable<AuditLogDto>
        data={logs.data?.items}
        loading={logs.isLoading}
        error={logs.error}
        onRetry={() => void logs.refetch()}
        csvName="audit-log"
        emptyTitle={t('No audit entries for these filters')}
        getRowId={(r) => String(r.auditLogId)}
        paging={{
          page: filter.page,
          pageSize: filter.pageSize,
          total: logs.data?.total ?? 0,
          onPageChange: (p) => update({ page: String(p) }),
        }}
        renderExpanded={(r) => (
          <div className="tablet:grid-cols-2 grid gap-3">
            <div>
              <div className="text-muted mb-1 text-xs font-semibold">{t('Before')}</div>
              <pre className="bg-canvas max-h-64 overflow-auto rounded-[6px] p-2 text-xs">{pretty(r.oldValues)}</pre>
            </div>
            <div>
              <div className="text-muted mb-1 text-xs font-semibold">{t('After')}</div>
              <pre className="bg-canvas max-h-64 overflow-auto rounded-[6px] p-2 text-xs">{pretty(r.newValues)}</pre>
            </div>
          </div>
        )}
        toolbar={
          <>
            <DateRangePicker
              value={{ from: filter.from ?? '', to: filter.to ?? '' }}
              onChange={(r) => update({ from: r.from, to: r.to })}
            />
            <SearchBox
              value={filter.user ?? ''}
              onChange={(user) => update({ user })}
              placeholder={t('User')}
              className="w-40"
            />
            <Select
              aria-label={t('Action')}
              value={filter.action ?? ''}
              onChange={(e) => update({ action: e.target.value })}
              className="w-44"
            >
              <option value="">{t('All actions')}</option>
              {(facets.data?.actions ?? []).map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </Select>
            <Select
              aria-label={t('Record type')}
              value={filter.entity ?? ''}
              onChange={(e) => update({ entity: e.target.value })}
              className="w-44"
            >
              <option value="">{t('All record types')}</option>
              {(facets.data?.entities ?? []).map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </Select>
          </>
        }
        columns={[
          {
            header: t('When'),
            accessorKey: 'timestamp',
            cell: (c) => (
              <span className="whitespace-nowrap tabular-nums">{localDateTime(c.row.original.timestamp)}</span>
            ),
          },
          { header: t('User'), accessorKey: 'userName' },
          {
            header: t('Action'),
            accessorKey: 'action',
            cell: (c) => <span className="font-medium">{c.row.original.action}</span>,
          },
          {
            header: t('Record'),
            id: 'record',
            accessorFn: (r) => `${r.entityName}${r.entityId ? ` #${r.entityId}` : ''}`,
          },
          { header: t('Approved by'), accessorKey: 'approvedByName' },
          { header: t('IP address'), accessorKey: 'ipAddress' },
        ]}
      />
    </div>
  );
}
