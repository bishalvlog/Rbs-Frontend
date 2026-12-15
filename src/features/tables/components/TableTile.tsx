import { BellRing, ChefHat, MoreVertical, Users } from 'lucide-react';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableDto } from '@/api/types';
import { Money } from '@/shared/components/Money';
import { cn } from '@/shared/lib/cn';
import { localTime, minutesSince } from '@/shared/lib/dates';

const STATUS_STYLE: Record<TableDto['status'], string> = {
  Available: 'border-table-available bg-table-available/8',
  Occupied: 'border-table-occupied bg-table-occupied/10',
  Reserved: 'border-table-reserved bg-table-reserved/10',
  Cleaning: 'border-table-cleaning bg-table-cleaning/12',
};
const STATUS_TEXT: Record<TableDto['status'], string> = {
  Available: 'text-table-available',
  Occupied: 'text-table-occupied',
  Reserved: 'text-table-reserved',
  Cleaning: 'text-table-cleaning',
};

/** One floor-plan tile (FR-TBL-02). Tap opens; long press or the menu button shows Transfer, Merge and Mark cleaned. */
export function TableTile({ table, now, onTap, onMenu }: { table: TableDto; now: Date; onTap: () => void; onMenu: () => void }) {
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

  return (
    <div className={cn('relative rounded-[8px] border-2 bg-white transition-shadow', STATUS_STYLE[table.status], table.readyKots > 0 && 'ring-4 ring-emerald-400/70')}>
      <button
        type="button"
        className="flex min-h-32 w-full flex-col items-start gap-1 p-3 text-left"
        onClick={() => !longPressed.current && onTap()}
        onPointerDown={startPress}
        onPointerUp={endPress}
        onPointerLeave={endPress}
        onContextMenu={(e) => {
          e.preventDefault();
          onMenu();
        }}
        aria-label={t('Table {{no}}, {{status}}', { no: table.tableNo, status: t(table.status) })}
      >
        <span className="text-xl font-bold">{table.tableNo}</span>
        <span className="flex items-center gap-2 text-xs">
          <span className={cn('font-semibold uppercase', STATUS_TEXT[table.status])}>{t(table.status)}</span>
          <span className="flex items-center gap-1 text-muted"><Users className="size-3" aria-hidden />{table.guestCount ?? 0}/{table.capacity}</span>
        </span>
        {table.status === 'Occupied' && (
          <>
            <Money value={table.runningTotal ?? 0} className="text-base font-semibold" />
            {seated !== null && <span className="text-xs text-muted">{t('{{min}} min seated', { min: seated })}</span>}
          </>
        )}
        {table.nextReservation && table.status !== 'Occupied' && (
          <span className="text-xs text-table-reserved">
            {localTime(table.nextReservation.reservedFor)} · {table.nextReservation.customerName} ({table.nextReservation.partySize})
          </span>
        )}
        <span className="mt-auto flex flex-wrap gap-1">
          {table.readyKots > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-semibold text-white"><ChefHat className="size-3" aria-hidden />{t('Ready')}</span>}
          {table.billRequested && <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-white"><BellRing className="size-3" aria-hidden />{t('Bill requested')}</span>}
        </span>
      </button>
      <button type="button" onClick={onMenu} className="absolute top-1 right-1 hidden size-9 place-items-center rounded-[6px] text-muted hover:bg-white tablet:grid" aria-label={t('More actions for table {{no}}', { no: table.tableNo })}>
        <MoreVertical className="size-4" />
      </button>
    </div>
  );
}
