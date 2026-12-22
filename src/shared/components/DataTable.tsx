import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
  type VisibilityState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Columns3, Download } from 'lucide-react';
import { Fragment, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';
import { EmptyState, ErrorState, LoadingState } from './StatusPages';
import { Button } from './ui/button';
import { Checkbox, DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from './ui/misc';

export interface ServerPaging {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}

interface Props<T> {
  columns: ColumnDef<T, unknown>[];
  data: T[] | undefined;
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  paging?: ServerPaging;
  emptyTitle?: string;
  /** Expandable rows, e.g. old and new values in the audit log. */
  renderExpanded?: (row: T) => ReactNode;
  getRowId?: (row: T) => string;
  onRowClick?: (row: T) => void;
  csvName?: string;
  toolbar?: ReactNode;
}

/** A column with this id (the row's ⋯ menu) stays pinned to the right edge when the table scrolls sideways. */
const ACTIONS = 'actions';

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** TanStack Table wrapper: sorting, server paging, column chooser, CSV export of visible columns, expandable rows. */
export function DataTable<T>({
  columns,
  data,
  loading,
  error,
  onRetry,
  paging,
  emptyTitle,
  renderExpanded,
  getRowId,
  onRowClick,
  csvName,
  toolbar,
}: Props<T>) {
  const { t } = useTranslation();
  const [sorting, setSorting] = useState<SortingState>([]);
  const [visibility, setVisibility] = useState<VisibilityState>({});
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const table = useReactTable({
    data: data ?? [],
    columns,
    state: { sorting, columnVisibility: visibility },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setVisibility,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getRowId,
  });

  const exportCsv = () => {
    const cols = table.getVisibleLeafColumns().filter((c) => c.id !== '_expand' && c.id !== 'actions');
    const header = cols
      .map((c) => csvCell(typeof c.columnDef.header === 'string' ? c.columnDef.header : c.id))
      .join(',');
    const rows = table.getRowModel().rows.map((r) => cols.map((c) => csvCell(r.getValue(c.id))).join(','));
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${csvName ?? 'export'}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const pages = paging ? Math.max(1, Math.ceil(paging.total / paging.pageSize)) : 1;

  return (
    <div className="shadow-card rounded-card overflow-hidden bg-white">
      <div className="border-divider flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">{toolbar}</div>
        <div className="flex gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="ghost">
                <Columns3 />
                {t('Columns')}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              {table
                .getAllLeafColumns()
                .filter((c) => c.getCanHide() && typeof c.columnDef.header === 'string')
                .map((c) => (
                  <label key={c.id} className="flex h-9 items-center gap-2 px-2 text-sm">
                    <Checkbox checked={c.getIsVisible()} onCheckedChange={(v) => c.toggleVisibility(!!v)} />
                    {c.columnDef.header as string}
                  </label>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button size="sm" variant="ghost" onClick={exportCsv} disabled={!data?.length}>
            <Download />
            CSV
          </Button>
        </div>
      </div>
      {error ? (
        <ErrorState problem={error} onRetry={onRetry} />
      ) : loading && !data ? (
        <LoadingState />
      ) : !data?.length ? (
        <EmptyState title={emptyTitle ?? t('Nothing here yet')} />
      ) : (
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {renderExpanded && <th className="w-10" aria-label={t('Expand')} />}
                  {hg.headers.map((h) => {
                    const sorted = h.column.getIsSorted();
                    return (
                      <th
                        key={h.id}
                        aria-sort={sorted ? (sorted === 'asc' ? 'ascending' : 'descending') : undefined}
                        data-sticky={h.column.id === ACTIONS ? 'end' : undefined}
                      >
                        {h.isPlaceholder ? null : h.column.getCanSort() ? (
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 uppercase"
                            onClick={h.column.getToggleSortingHandler()}
                          >
                            {flexRender(h.column.columnDef.header, h.getContext())}
                            {sorted === 'asc' ? (
                              <ArrowUp className="size-3" />
                            ) : sorted === 'desc' ? (
                              <ArrowDown className="size-3" />
                            ) : null}
                          </button>
                        ) : (
                          flexRender(h.column.columnDef.header, h.getContext())
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <Fragment key={row.id}>
                  <tr
                    className={cn(onRowClick && 'hover:bg-surface-muted cursor-pointer')}
                    onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                  >
                    {renderExpanded && (
                      <td className="px-1">
                        <button
                          type="button"
                          className="hover:bg-canvas grid size-10 place-items-center rounded pointer-coarse:size-12"
                          aria-expanded={!!expanded[row.id]}
                          aria-label={t('Show details')}
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpanded((x) => ({ ...x, [row.id]: !x[row.id] }));
                          }}
                        >
                          {expanded[row.id] ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                        </button>
                      </td>
                    )}
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} data-sticky={cell.column.id === ACTIONS ? 'end' : undefined}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                  {renderExpanded && expanded[row.id] && (
                    <tr className="bg-surface-muted">
                      <td colSpan={row.getVisibleCells().length + 1} className="px-4 py-3">
                        {renderExpanded(row.original)}
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {paging && paging.total > 0 && (
        <div className="border-divider text-muted flex items-center justify-between border-t px-4 py-3 text-sm">
          <span>
            {t('{{total}} rows · page {{page}} of {{pages}}', { total: paging.total, page: paging.page, pages })}
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={paging.page <= 1}
              onClick={() => paging.onPageChange(paging.page - 1)}
            >
              {t('Previous')}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={paging.page >= pages}
              onClick={() => paging.onPageChange(paging.page + 1)}
            >
              {t('Next')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
