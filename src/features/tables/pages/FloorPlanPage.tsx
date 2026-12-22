import { Plus, ShoppingBag } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';
import type { TableDto } from '@/api/types';
import { Can } from '@/shared/components/Can';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { Button } from '@/shared/components/ui/button';
import { FilterPills } from '@/shared/components/ui/pills';
import { Perm } from '@/shared/constants/permissions';
import { useNow } from '@/shared/hooks';
import { cn } from '@/shared/lib/cn';
import { OpenTableDialog } from '../components/OpenTableDialog';
import { TableActionsDialog } from '../components/TableActionsDialog';
import { TableTile, TILE_STYLE, tileLook, type TileLook } from '../components/TableTile';
import { useTables } from '../hooks';

/**
 * Floor plan, the waiter's home (FR-TBL-02): tiles by area (pills when there is more than one), coloured by status with
 * "bill requested" in orange, live over SignalR.
 */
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

  const tap = (table: TableDto) => {
    if (table.orderId) navigate(`/orders/${table.orderId}`);
    else if (table.status === 'Cleaning') setMenuFor(table);
    else setSeating(table);
  };

  if (tables.isLoading) return <LoadingState rows={6} />;
  if (tables.error) return <ErrorState problem={tables.error} onRetry={() => void tables.refetch()} />;
  if (!tables.data?.length) return <EmptyState title={t('No tables set up yet')} />;

  const all = tables.data;
  const inUse = all.filter((x) => x.status === 'Occupied').length;
  const reservations = all.filter((x) => x.nextReservation).length;
  const legend: { look: TileLook; label: string; n: number }[] = [
    { look: 'Available', label: t('Available'), n: all.filter((x) => x.status === 'Available').length },
    { look: 'Occupied', label: t('Occupied'), n: all.filter((x) => tileLook(x) === 'Occupied').length },
    { look: 'BillPending', label: t('Bill requested'), n: all.filter((x) => tileLook(x) === 'BillPending').length },
    { look: 'Reserved', label: t('Reserved'), n: all.filter((x) => x.status === 'Reserved').length },
    { look: 'Cleaning', label: t('Cleaning'), n: all.filter((x) => x.status === 'Cleaning').length },
  ];

  return (
    <div className="tablet:p-8 space-y-5 p-4">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl leading-tight font-semibold tracking-tight">{t('Floor plan')}</h1>
          <p className="text-muted mt-1 text-sm">
            {t('{{n}} of {{total}} tables in use', { n: inUse, total: all.length })}
            {reservations > 0 && ` · ${t('{{n}} upcoming reservations', { n: reservations })}`}
          </p>
        </div>
        <Can perm={Perm.OrderCreate}>
          <div className="flex gap-2">
            <Button variant="secondary" asChild>
              <Link to="/orders/new?type=takeaway">
                <ShoppingBag />
                {t('Takeaway')}
              </Link>
            </Button>
            <Button variant="secondary" asChild>
              <Link to="/orders/new?type=delivery">
                <Plus />
                {t('Delivery')}
              </Link>
            </Button>
          </div>
        </Can>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {areas.length > 1 ? (
          <FilterPills
            label={t('Area')}
            value={area}
            onChange={(v) => setParams({ area: v }, { replace: true })}
            options={areas.map((a) => ({ value: a, label: a, count: all.filter((x) => x.area === a).length }))}
          />
        ) : (
          <span />
        )}
        <ul className="text-neutral-ink flex flex-wrap gap-4 text-[13px]" aria-label={t('Legend')}>
          {legend.map((l) => (
            <li key={l.look} className="flex items-center gap-1.5">
              <span className={cn('size-2.5 rounded-[3px] border-[1.5px]', TILE_STYLE[l.look])} aria-hidden />
              {l.label} <span className="text-muted">{l.n}</span>
            </li>
          ))}
        </ul>
      </div>
      <section
        aria-label={t('Tables in {{area}}', { area })}
        className="shadow-card rounded-[20px] bg-white bg-[radial-gradient(#e6e3dc_1px,transparent_1px)] bg-size-[20px_20px] p-7"
      >
        <ul className="tablet:grid-cols-[repeat(auto-fill,minmax(132px,1fr))] tablet:gap-5 grid grid-cols-[repeat(auto-fill,minmax(100px,1fr))] gap-3">
          {visible.map((table) => (
            <li key={table.tableId}>
              <TableTile table={table} now={now} onTap={() => tap(table)} onMenu={() => setMenuFor(table)} />
            </li>
          ))}
        </ul>
      </section>
      {seating && <OpenTableDialog table={seating} onClose={() => setSeating(null)} />}
      {menuFor && <TableActionsDialog table={menuFor} tables={tables.data} onClose={() => setMenuFor(null)} />}
    </div>
  );
}
