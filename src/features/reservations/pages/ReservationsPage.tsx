import { CalendarPlus, ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import type { ReservationDto, TableDto } from '@/api/types';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { DualDate } from '@/shared/components/DualDate';
import { Money } from '@/shared/components/Money';
import { PageHeader } from '@/shared/components/PageHeader';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { Button } from '@/shared/components/ui/button';
import { DateInput } from '@/shared/components/DateInput';
import { Label } from '@/shared/components/ui/input';
import { Card, CardHeader, Checkbox } from '@/shared/components/ui/misc';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { useOutletSettings } from '@/shared/hooks/useOutletSettings';
import { cn } from '@/shared/lib/cn';
import { localTime, todayIso } from '@/shared/lib/dates';
import { ReservationDialog } from '../components/ReservationDialog';
import { useCancelReservation, useFloorTables, useReservations, useSeatReservation } from '../hooks';

const OPEN_HOUR = 10;
const CLOSE_HOUR = 23;
const STEP = 30;

const shiftDay = (iso: string, days: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const toMinutes = (hhmm: string) => {
  const [h = 0, m = 0] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
const toHhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/**
 * Reservations (FR-TBL-04, 05): a day timeline per table plus a list. Tapping a free slot starts a booking for that
 * table and time (the touch-friendly form of "drag to create"); a booking blocks one reservation slot.
 */
export function Component() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const date = params.get('date') ?? todayIso();
  const view = params.get('view') ?? 'timeline';
  const list = useReservations(date);
  const tables = useFloorTables();
  const settings = useOutletSettings();
  const seat = useSeatReservation();
  const cancel = useCancelReservation();
  const [editing, setEditing] = useState<{
    reservation?: ReservationDto;
    preset?: { date: string; time: string; tableId?: number };
  } | null>(null);
  const [cancelling, setCancelling] = useState<ReservationDto | null>(null);
  const [refund, setRefund] = useState(true);
  const slot = settings.data?.reservationSlotMinutes ?? 90;

  const setDate = (d: string) => setParams({ date: d, view });
  const active = useMemo(
    () => (list.data ?? []).filter((r) => r.status === 'Booked' || r.status === 'Seated'),
    [list.data],
  );

  const seatNow = async (r: ReservationDto) => {
    try {
      const order = await seat.mutateAsync(r);
      notify.success(t('Guests seated'));
      navigate(`/orders/${order.orderId}`);
    } catch (e) {
      showProblem(e);
    }
  };

  const doCancel = async () => {
    if (!cancelling) return;
    try {
      await cancel.mutateAsync({ id: cancelling.reservationId, refund: cancelling.advanceAmount > 0 && refund });
      notify.success(t('Reservation cancelled'));
    } catch (e) {
      showProblem(e);
      throw e;
    }
  };

  const actions = (r: ReservationDto) =>
    r.status === 'Booked' ? (
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={!r.tableId || date !== todayIso()}
          loading={seat.isPending && seat.variables?.reservationId === r.reservationId}
          onClick={() => void seatNow(r)}
        >
          {t('Seat now')}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setEditing({ reservation: r })}>
          {t('Edit')}
        </Button>
        <Button
          size="sm"
          variant="danger-outline"
          onClick={() => {
            setRefund(true);
            setCancelling(r);
          }}
        >
          {t('Cancel')}
        </Button>
      </div>
    ) : r.status === 'Seated' && r.orderId ? (
      <Button size="sm" variant="secondary" onClick={() => navigate(`/orders/${r.orderId}`)}>
        {t('Open order')}
      </Button>
    ) : null;

  return (
    <div>
      <PageHeader
        title={t('Reservations')}
        actions={
          <Button onClick={() => setEditing({ preset: { date, time: '19:00' } })}>
            <CalendarPlus />
            {t('New reservation')}
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap items-end gap-2">
        <Button
          variant="secondary"
          size="icon"
          aria-label={t('Previous day')}
          onClick={() => setDate(shiftDay(date, -1))}
        >
          <ChevronLeft />
        </Button>
        <div className="space-y-1">
          <Label htmlFor="res-day">{t('Date')}</Label>
          <DateInput id="res-day" value={date} onChange={(v) => v && setDate(v)} clearable={false} className="w-48" />
        </div>
        <Button variant="secondary" size="icon" aria-label={t('Next day')} onClick={() => setDate(shiftDay(date, 1))}>
          <ChevronRight />
        </Button>
        <Button variant="ghost" onClick={() => setDate(todayIso())}>
          {t('Today')}
        </Button>
        <DualDate value={date} className="text-muted ms-2 text-sm" />
      </div>

      <Tabs value={view} onValueChange={(v) => setParams({ date, view: v })}>
        <TabsList>
          <TabsTrigger value="timeline">{t('Timeline')}</TabsTrigger>
          <TabsTrigger value="list">
            {t('List')} ({active.length})
          </TabsTrigger>
        </TabsList>
        <TabsContent value="timeline">
          {list.isLoading || tables.isLoading ? (
            <LoadingState />
          ) : list.error || tables.error ? (
            <ErrorState problem={list.error ?? tables.error} onRetry={() => void list.refetch()} />
          ) : (
            <Timeline
              tables={tables.data ?? []}
              reservations={active}
              slot={slot}
              onCreate={(tableId, time) => setEditing({ preset: { date, time, tableId } })}
              onOpen={(r) => setEditing({ reservation: r })}
            />
          )}
        </TabsContent>
        <TabsContent value="list">
          {list.isLoading ? (
            <LoadingState />
          ) : list.error ? (
            <ErrorState problem={list.error} onRetry={() => void list.refetch()} />
          ) : !list.data?.length ? (
            <EmptyState title={t('No reservations for this day')} />
          ) : (
            <ul className="space-y-2">
              {[...list.data]
                .sort((a, b) => a.reservedFor.localeCompare(b.reservedFor))
                .map((r) => (
                  <li key={r.reservationId}>
                    <Card className="flex flex-wrap items-center gap-4 p-3">
                      <div className="w-16 text-lg font-semibold tabular-nums">{localTime(r.reservedFor)}</div>
                      <div className="min-w-48 flex-1">
                        <div className="font-medium">
                          {r.customerName} · {t('{{n}} guests', { n: r.partySize })}
                        </div>
                        <div className="text-muted text-sm">
                          {r.customerPhone} · {r.tableNo ? t('Table {{no}}', { no: r.tableNo }) : t('No table yet')}
                          {r.advanceAmount > 0 && (
                            <>
                              {' '}
                              · {t('Deposit')} <Money value={r.advanceAmount} />
                            </>
                          )}
                        </div>
                        {r.notes && <div className="text-sm">{r.notes}</div>}
                      </div>
                      <StatusBadge status={r.status} />
                      {actions(r)}
                    </Card>
                  </li>
                ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>

      {editing && (
        <ReservationDialog
          reservation={editing.reservation}
          preset={editing.preset}
          tables={tables.data ?? []}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={!!cancelling}
        onOpenChange={(o) => !o && setCancelling(null)}
        title={t('Cancel reservation?')}
        description={cancelling ? `${cancelling.customerName} · ${localTime(cancelling.reservedFor)}` : undefined}
        confirmLabel={t('Cancel reservation')}
        danger
        onConfirm={doCancel}
      >
        {cancelling && cancelling.advanceAmount > 0 && (
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={refund} onCheckedChange={(v) => setRefund(v === true)} />
            {t('Refund the deposit')} (<Money value={cancelling.advanceAmount} />)
          </label>
        )}
      </ConfirmDialog>
    </div>
  );
}

function Timeline({
  tables,
  reservations,
  slot,
  onCreate,
  onOpen,
}: {
  tables: TableDto[];
  reservations: ReservationDto[];
  slot: number;
  onCreate: (tableId: number, time: string) => void;
  onOpen: (r: ReservationDto) => void;
}) {
  const { t } = useTranslation();
  const start = OPEN_HOUR * 60;
  const cells = Array.from({ length: ((CLOSE_HOUR - OPEN_HOUR) * 60) / STEP }, (_, i) => start + i * STEP);
  const unassigned = reservations.filter((r) => !r.tableId);
  const sorted = [...tables].sort((a, b) => a.area.localeCompare(b.area) || a.sortOrder - b.sortOrder);

  return (
    <Card className="overflow-x-auto p-0">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{t('Reservations by table and time')}</caption>
        <thead>
          <tr>
            <th scope="col" className="sticky start-0 z-10 bg-white p-2 text-start">
              {t('Table')}
            </th>
            {cells.map((c) => (
              <th
                key={c}
                scope="col"
                className="border-border text-muted min-w-14 border-s p-1 text-start text-xs font-normal"
              >
                {c % 60 === 0 ? toHhmm(c) : ''}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((table) => {
            const mine = reservations.filter((r) => r.tableId === table.tableId);
            const covering = (c: number) =>
              mine.find((r) => {
                const s = toMinutes(localTime(r.reservedFor));
                return c >= s - (s % STEP) && c < s + slot;
              });
            const row: ReactNode[] = [];
            for (let i = 0; i < cells.length; i++) {
              const c = cells[i]!;
              const r = covering(c);
              if (r) {
                let span = 1;
                while (i + span < cells.length && covering(cells[i + span]!) === r) span++;
                row.push(
                  <td key={c} colSpan={span} className="border-border border-s p-0.5">
                    <button
                      type="button"
                      onClick={() => onOpen(r)}
                      className={cn(
                        'rounded-input w-full truncate px-2 py-1.5 text-start text-xs font-medium text-white',
                        r.status === 'Seated' ? 'bg-table-occupied' : 'bg-primary',
                      )}
                      aria-label={t('{{time}}, {{name}}, {{n}} guests', {
                        time: localTime(r.reservedFor),
                        name: r.customerName,
                        n: r.partySize,
                      })}
                    >
                      {localTime(r.reservedFor)} {r.customerName} ({r.partySize})
                    </button>
                  </td>,
                );
                i += span - 1;
              } else {
                row.push(
                  <td key={c} className="border-border border-s p-0.5">
                    <button
                      type="button"
                      onClick={() => onCreate(table.tableId, toHhmm(c))}
                      className="rounded-input hover:bg-primary-tint focus-visible:bg-primary-tint h-8 w-full"
                      aria-label={t('Book {{table}} at {{time}}', { table: table.tableNo, time: toHhmm(c) })}
                    />
                  </td>,
                );
              }
            }
            return (
              <tr key={table.tableId} className="border-border border-t">
                <th scope="row" className="sticky start-0 z-10 bg-white p-2 text-start font-medium whitespace-nowrap">
                  {table.tableNo} <span className="text-muted text-xs font-normal">({table.capacity})</span>
                </th>
                {row}
              </tr>
            );
          })}
        </tbody>
      </table>
      {unassigned.length > 0 && (
        <div className="border-border border-t p-3">
          <CardHeader title={t('Waiting for a table')} />
          <ul className="flex flex-wrap gap-2">
            {unassigned.map((r) => (
              <li key={r.reservationId}>
                <Button size="sm" variant="secondary" onClick={() => onOpen(r)}>
                  {localTime(r.reservedFor)} {r.customerName} ({r.partySize})
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
