import { Printer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { KotDto } from '@/api/types';
import { cn } from '@/shared/lib/cn';
import { localTime, minutesSince } from '@/shared/lib/dates';
import { formatQty } from '@/shared/lib/money';
import { kotTimer, type TimerTone } from '../timer';

/** Ticket header colour from the countdown: light, orange in the last minutes, brick once late. */
const TIMER_HEAD: Record<TimerTone, string> = {
  ok: 'bg-age-fresh text-kds-card-text',
  warn: 'bg-age-warn text-accent-ink',
  late: 'bg-age-late text-white',
};
const TIMER_PILL: Record<TimerTone, string> = {
  ok: 'bg-white text-kds-card-text',
  warn: 'bg-white text-age-warn-strong',
  late: 'bg-white text-age-late-strong motion-safe:animate-pulse',
};
const TIMER_BAR: Record<TimerTone, string> = { ok: 'bg-dark', warn: 'bg-age-warn-strong', late: 'bg-age-late-strong' };

export interface Ageing {
  amber: number;
  red: number;
}

/**
 * KOT ticket: a white card on the dark kitchen screen with a coloured header strip. With an estimated ready time (from
 * the items' prep minutes) it counts down "Ready in mm:ss" over a thin progress bar and the header turns orange in the
 * last 2 minutes (or last 20%) and brick with "Late by n min" once overdue. Without one, the header turns orange after
 * `amber` minutes and brick after `red` (configurable). Tickets in the Ready column have a green header. `now` comes
 * from the page, so one interval drives every card.
 */
export function KotCard({
  kot,
  now,
  ageing,
  onAdvance,
  onPrint,
  busy,
}: {
  kot: KotDto;
  now: Date;
  ageing: Ageing;
  onAdvance: () => void;
  onPrint: () => void;
  busy?: boolean;
}) {
  const { t } = useTranslation();
  const age = minutesSince(kot.createdAt, now);
  const timer = kotTimer(kot, now);
  const ageHead =
    age >= ageing.red
      ? 'bg-age-late text-white'
      : age >= ageing.amber
        ? 'bg-age-warn text-accent-ink'
        : 'bg-age-fresh text-kds-card-text';
  const head = kot.isCancellation
    ? 'bg-age-late text-white'
    : kot.status === 'Ready'
      ? 'bg-kds-ready text-white'
      : timer
        ? TIMER_HEAD[timer.tone]
        : ageHead;
  const next = kot.isCancellation
    ? t('Acknowledge')
    : kot.status === 'New'
      ? t('Start cooking')
      : kot.status === 'Preparing'
        ? t('Mark ready')
        : t('Served');

  return (
    <article
      className={cn(
        'bg-kds-card text-kds-card-text overflow-hidden rounded-[14px] shadow-lg',
        kot.isCancellation && 'ring-age-late ring-2',
      )}
      aria-label={t('KOT {{no}}', { no: kot.kotNo })}
    >
      <header className={cn('flex items-center justify-between gap-2 py-2 ps-3.5 pe-1.5', head)}>
        <div className="min-w-0">
          <p className="font-display truncate text-[17px] font-bold">
            {kot.isCancellation && (
              <span className="text-age-late-strong me-2 rounded bg-white px-1.5 text-sm">{t('VOID')}</span>
            )}
            {kot.tableNo ? t('Table {{no}}', { no: kot.tableNo }) : t(kot.orderType)}
          </p>
          <p className="truncate text-[13px] font-semibold">
            {t('KOT {{no}}', { no: kot.kotNo })} · #{kot.orderNo}
            {kot.waiterName && ` · ${kot.waiterName}`}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {timer ? (
            <span
              role="timer"
              data-tone={timer.tone}
              className={cn(
                'rounded-full px-2.5 py-0.5 text-sm font-bold whitespace-nowrap tabular-nums',
                TIMER_PILL[timer.tone],
              )}
              title={t('Ordered {{time}} · ready by {{ready}}', {
                time: localTime(kot.createdAt),
                ready: localTime(kot.estimatedReadyAt!),
              })}
            >
              {timer.tone === 'late'
                ? t('Late by {{min}} min', { min: timer.lateMinutes })
                : t('Ready in {{time}}', { time: timer.clock })}
            </span>
          ) : (
            <span className="text-[13px] font-bold whitespace-nowrap tabular-nums" title={localTime(kot.createdAt)}>
              {t('{{min}} min', { min: age })}
            </span>
          )}
          <button
            type="button"
            onClick={onPrint}
            className="tap-target hover:bg-black/10"
            aria-label={t('Print KOT {{no}}', { no: kot.kotNo })}
          >
            <Printer className="size-4" />
          </button>
        </div>
      </header>
      {timer && (
        <div
          className="bg-divider h-1.5"
          role="progressbar"
          aria-label={t('Preparation time used')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(timer.progress * 100)}
        >
          <div
            className={cn('h-full motion-safe:transition-[width] motion-safe:duration-1000', TIMER_BAR[timer.tone])}
            style={{ width: `${timer.progress * 100}%` }}
          />
        </div>
      )}
      <ul className="space-y-2 px-3.5 py-3 text-[15px]">
        {kot.items.map((i) => (
          <li
            key={i.orderItemId}
            className={cn(
              'flex gap-2.5',
              i.isVoid && (kot.isCancellation ? 'text-danger line-through' : 'text-muted line-through'),
            )}
          >
            <span className="min-w-6 font-bold tabular-nums">{formatQty(i.quantity)}×</span>
            <span className="min-w-0">
              <span className="font-medium">{i.name}</span>
              {i.isVoid && !kot.isCancellation && (
                <span className="bg-age-late ms-2 rounded px-1 text-xs font-bold text-white no-underline">
                  {t('VOID')}
                </span>
              )}
              {i.prepMinutes != null && i.prepMinutes > 0 && !i.isVoid && (
                <span className="text-muted ms-2 text-[13px]">· {t('{{min}} min', { min: i.prepMinutes })}</span>
              )}
              {!!i.modifiers?.length && (
                <ul className="text-info text-[13px] font-semibold" aria-label={t('Add-ons')}>
                  {i.modifiers.map((m, n) => (
                    <li key={n}>+ {m.name}</li>
                  ))}
                </ul>
              )}
              {i.specialInstructions && (
                <span className="text-warning block text-[13px] font-semibold">→ {i.specialInstructions}</span>
              )}
            </span>
          </li>
        ))}
      </ul>
      <div className="px-3.5 pb-3.5">
        <button
          type="button"
          disabled={busy}
          onClick={onAdvance}
          className={cn(
            'h-12 w-full rounded-[10px] text-[15px] font-semibold text-white disabled:opacity-60',
            kot.isCancellation ? 'bg-danger hover:bg-age-late-strong' : 'bg-kds-start hover:bg-dark-hover',
          )}
        >
          {next}
        </button>
      </div>
    </article>
  );
}
