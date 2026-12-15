import { Plus, ShoppingBag } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';
import type { TableDto } from '@/api/types';
import { Can } from '@/shared/components/Can';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { Button } from '@/shared/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { TABLE_STATUSES } from '@/shared/constants/enums';
import { Perm } from '@/shared/constants/permissions';
import { useNow } from '@/shared/hooks';
import { cn } from '@/shared/lib/cn';
import { OpenTableDialog } from '../components/OpenTableDialog';
import { TableActionsDialog } from '../components/TableActionsDialog';
import { TableTile } from '../components/TableTile';
import { useTables } from '../hooks';

const DOT: Record<TableDto['status'], string> = {
  Available: 'bg-table-available',
  Occupied: 'bg-table-occupied',
  Reserved: 'bg-table-reserved',
  Cleaning: 'bg-table-cleaning',
};

/** Floor plan, the waiter's home (FR-TBL-02): tiles by area, coloured by status, live over SignalR. */
export function Component() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tables = useTables();
  const now = useNow();
  const [seating, setSeating] = useState<TableDto | null>(null);
  const [menuFor, setMenuFor] = useState<TableDto | null>(null);

  const areas = useMemo(() => [...new Set((tables.data ?? []).map((x) => x.area))], [tables.data]);
  const area = params.get('area') ?? areas[0] ?? '';
  const visible = (tables.data ?? []).filter((x) => x.area === area);
  const counts = TABLE_STATUSES.map((s) => [s, (tables.data ?? []).filter((x) => x.status === s).length] as const);

  const tap = (table: TableDto) => {
    if (table.orderId) navigate(`/orders/${table.orderId}`);
    else if (table.status === 'Cleaning') setMenuFor(table);
    else setSeating(table);
  };

  if (tables.isLoading) return <LoadingState rows={6} />;
  if (tables.error) return <ErrorState problem={tables.error} onRetry={() => void tables.refetch()} />;
  if (!tables.data?.length) return <EmptyState title={t('No tables set up yet')} />;

  return (
    <div className="space-y-4 p-4">
      <h1 className="sr-only">{t('Tables')}</h1>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={area} onValueChange={(v) => setParams({ area: v }, { replace: true })}>
          <TabsList>
            {areas.map((a) => (
              <TabsTrigger key={a} value={a}>
                {a} <span className="ml-1 text-xs text-muted">({(tables.data ?? []).filter((x) => x.area === a).length})</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="flex gap-2">
          <Can perm={Perm.OrderCreate}>
            <Button variant="secondary" asChild>
              <Link to="/orders/new?type=takeaway"><ShoppingBag />{t('Takeaway')}</Link>
            </Button>
            <Button variant="secondary" asChild>
              <Link to="/orders/new?type=delivery"><Plus />{t('Delivery')}</Link>
            </Button>
          </Can>
        </div>
      </div>
      <ul className="flex flex-wrap gap-4 text-sm" aria-label={t('Legend')}>
        {counts.map(([s, n]) => (
          <li key={s} className="flex items-center gap-2"><span className={cn('size-3 rounded-full', DOT[s])} aria-hidden />{t(s)} <span className="text-muted">{n}</span></li>
        ))}
      </ul>
      <div className="grid grid-cols-2 gap-3 tablet:grid-cols-4 pos:grid-cols-6">
        {visible.map((table) => (
          <TableTile key={table.tableId} table={table} now={now} onTap={() => tap(table)} onMenu={() => setMenuFor(table)} />
        ))}
      </div>
      {seating && <OpenTableDialog table={seating} onClose={() => setSeating(null)} />}
      {menuFor && <TableActionsDialog table={menuFor} tables={tables.data} onClose={() => setMenuFor(null)} />}
    </div>
  );
}
