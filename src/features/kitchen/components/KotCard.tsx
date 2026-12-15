import { Printer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { KotDto } from '@/api/types';
import { cn } from '@/shared/lib/cn';
import { localTime, minutesSince } from '@/shared/lib/dates';
import { formatQty } from '@/shared/lib/money';

export interface Ageing {
  amber: number;
  red: number;
}

/** KOT ticket: thin top strip and timer pill turn gold after `amber` minutes and brick after `red` (configurable). */
export function KotCard({ kot, now, ageing, onAdvance, onPrint, busy }: { kot: KotDto; now: Date; ageing: Ageing; onAdvance: () => void; onPrint: () => void; busy?: boolean }) {
  const { t } = useTranslation();
  const age = minutesSince(kot.createdAt, now);
  const tone = age >= ageing.red ? 'bg-age-late' : age >= ageing.amber ? 'bg-age-warn' : 'bg-age-fresh';
  // Darker shades of the same ageing colours keep the minutes badge readable (white text, at least 4.5:1).
  const badge = age >= ageing.red ? 'bg-age-late-strong' : age >= ageing.amber ? 'bg-age-warn-strong' : 'bg-age-fresh-strong';
  const next = kot.isCancellation ? t('Acknowledge') : kot.status === 'New' ? t('Start') : kot.status === 'Preparing' ? t('Ready') : t('Served');
  const btn = kot.isCancellation ? 'bg-age-late' : kot.status === 'New' ? 'bg-kds-start' : kot.status === 'Preparing' ? 'bg-kds-ready' : 'bg-slate-600';

  return (
    <article className={cn('overflow-hidden rounded-[8px] bg-kds-card text-kds-text shadow-lg', kot.isCancellation && 'ring-2 ring-age-late')} aria-label={t('KOT {{no}}', { no: kot.kotNo })}>
      <div className={cn('h-1.5', tone)} aria-hidden />
      <header className="flex items-start justify-between gap-2 px-4 pt-3">
        <div>
          <p className="text-lg font-bold">
            {kot.isCancellation && <span className="mr-2 rounded bg-age-late px-1.5 text-sm">{t('VOID')}</span>}
            {t('KOT {{no}}', { no: kot.kotNo })}
          </p>
          <p className="text-sm opacity-80">
            {kot.tableNo ? t('Table {{no}}', { no: kot.tableNo }) : t(kot.orderType)} · #{kot.orderNo}
            {kot.waiterName && ` · ${kot.waiterName}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={cn('rounded-full px-2 py-0.5 text-sm font-semibold text-white tabular-nums', badge)} title={localTime(kot.createdAt)}>
            {t('{{min}} min', { min: age })}
          </span>
          <button type="button" onClick={onPrint} className="grid size-10 place-items-center rounded-[6px] hover:bg-white/10" aria-label={t('Print KOT {{no}}', { no: kot.kotNo })}>
            <Printer className="size-4" />
          </button>
        </div>
      </header>
      <ul className="space-y-1 px-4 py-3 text-lg">
        {kot.items.map((i) => (
          <li key={i.orderItemId} className={cn(i.isVoid && (kot.isCancellation ? 'text-red-300 line-through' : 'text-slate-400 line-through'))}>
            <span className="font-bold tabular-nums">{formatQty(i.quantity)} ×</span> {i.name}
            {i.isVoid && !kot.isCancellation && <span className="ml-2 rounded bg-age-late px-1 text-xs font-bold no-underline">{t('VOID')}</span>}
            {i.specialInstructions && <p className="text-base font-semibold text-amber-300">→ {i.specialInstructions}</p>}
          </li>
        ))}
      </ul>
      <button type="button" disabled={busy} onClick={onAdvance} className={cn('h-14 w-full text-lg font-semibold text-white disabled:opacity-60', btn)}>
        {next}
      </button>
    </article>
  );
}
