import { BellRing, ChefHat, MoreVertical } from 'lucide-react';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableDto } from '@/api/types';
import { Money } from '@/shared/components/Money';
import { cn } from '@/shared/lib/cn';
import { localTime, minutesSince } from '@/shared/lib/dates';

/** How a tile looks: the table status, or "bill pending" (orange) once the bill is asked for. */
export type TileLook = TableDto['status'] | 'BillPending';

export const tileLook = (table: TableDto): TileLook =>
  table.status === 'Occupied' && table.billRequested ? 'BillPending' : table.status;

export const TILE_STYLE: Record<TileLook, string> = {
  Available: 'border-dashed border-switch-off bg-white text-ink',
  Occupied: 'border-table-occupied bg-table-occupied text-white',
  Reserved: 'border-table-reserved bg-info-tint text-info',
  Cleaning: 'border-switch-off bg-neutral-tint text-neutral-ink',
  BillPending: 'border-table-billing bg-table-billing text-accent-ink',
};

/**
 * One floor-plan tile (FR-TBL-02): round for small tables, a rounded square from six seats. Tap opens; long press or
 * the menu button shows Transfer, Merge and Mark cleaned. A table with food ready in the kitchen gets a green ring.
 */
export function TableTile({
  table,
  now,
  onTap,
  onMenu,
}: {
  table: TableDto;
  now: Date;
  onTap: () => void;
  onMenu: () => void;
}) {
  const { t } = useTranslation();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressed = useRef(false);
  const startPress = () => {
    longPressed.current = false;
    timer.current = setTimeout(() => {
      longPressed.current = true;
      onMenu();
    }, 550);
  };
  const endPress = () => timer.current && clearTimeout(timer.current);
  const seated = table.seatedAt ? minutesSince(table.seatedAt, now) : null;
  const look = tileLook(table);
  const busy = table.status === 'Occupied';

  return (
    <div className="relative">
      <button
        type="button"
        className={cn(
          'flex aspect-square w-full flex-col items-center justify-center gap-0.5 border-[1.5px] p-2 text-center transition-shadow',
          table.capacity >= 6 ? 'rounded-[18px]' : 'rounded-full',
          TILE_STYLE[look],
          table.readyKots > 0 && 'ring-success ring-4 ring-offset-2',
        )}
        onClick={() => !longPressed.current && onTap()}
        onPointerDown={startPress}
        onPointerUp={endPress}
        onPointerLeave={endPress}
        onContextMenu={(e) => {
          e.preventDefault();
          onMenu();
        }}
        aria-label={t('Table {{no}}, {{status}}', {
          no: table.tableNo,
          status: look === 'BillPending' ? t('Bill requested') : t(table.status),
        })}
      >
        <span className="font-display text-[22px] leading-tight font-bold">{table.tableNo}</span>
        <span className="text-xs font-medium">
          {busy && table.guestCount
            ? t('{{n}} of {{total}} seats', { n: table.guestCount, total: table.capacity })
            : t('{{n}} seats', { n: table.capacity })}
        </span>
        {busy && (
          <>
            <Money value={table.runningTotal ?? 0} className="text-xs font-semibold" />
            {seated !== null && <span className="text-xs">{t('{{min}} min seated', { min: seated })}</span>}
          </>
        )}
        {table.nextReservation && !busy && (
          <span className="line-clamp-2 text-xs font-semibold">
            {localTime(table.nextReservation.reservedFor)} · {table.nextReservation.customerName} (
            {table.nextReservation.partySize})
          </span>
        )}
        {table.status === 'Cleaning' && <span className="text-xs font-semibold">{t('Cleaning')}</span>}
        {(table.readyKots > 0 || table.billRequested) && (
          <span className="mt-0.5 flex flex-wrap justify-center gap-1">
            {table.readyKots > 0 && (
              <span className="bg-success inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold text-white">
                <ChefHat className="size-3" aria-hidden />
                {t('Ready')}
              </span>
            )}
            {table.billRequested && <BellRing className="size-3.5" aria-hidden />}
          </span>
        )}
      </button>
      <button
        type="button"
        onClick={onMenu}
        className="text-muted hover:text-ink border-border tablet:grid absolute -top-1 -right-1 hidden size-10 place-items-center rounded-full border bg-white shadow-sm pointer-coarse:size-12"
        aria-label={t('More actions for table {{no}}', { no: table.tableNo })}
      >
        <MoreVertical className="size-4" />
      </button>
    </div>
  );
}
