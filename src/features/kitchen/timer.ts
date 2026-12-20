import type { KotDto } from '@/api/types';

export type TimerTone = 'ok' | 'warn' | 'late';

export interface KotTimer {
  tone: TimerTone;
  /** Milliseconds until the estimated ready time; negative once overdue. */
  remainingMs: number;
  /** Share of the estimated prep time used, 0 to 1. */
  progress: number;
  /** "12:30" while counting down. */
  clock: string;
  /** Whole minutes overdue (at least 1) once late. */
  lateMinutes: number;
}

/** Amber when this little time is left... */
export const WARN_MS = 2 * 60_000;
/** ...or when less than this share of the estimate is left. */
export const WARN_SHARE = 0.2;

const pad = (n: number) => String(n).padStart(2, '0');

/** mm:ss of a positive duration, rounding up so "0:00" only shows at the ready time. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

/**
 * Countdown to a KOT's estimated ready time (from the items' prep minutes). Null when there is no estimate, for
 * cancellation tickets, and once the ticket is ready: those keep showing their age instead.
 */
export function kotTimer(
  kot: Pick<KotDto, 'estimatedReadyAt' | 'createdAt' | 'status' | 'isCancellation'>,
  now: Date,
): KotTimer | null {
  if (!kot.estimatedReadyAt || kot.isCancellation || (kot.status !== 'New' && kot.status !== 'Preparing')) return null;
  const ready = new Date(kot.estimatedReadyAt).getTime();
  const created = new Date(kot.createdAt).getTime();
  if (Number.isNaN(ready) || Number.isNaN(created)) return null;
  const totalMs = Math.max(1, ready - created);
  const remainingMs = ready - now.getTime();
  const tone: TimerTone =
    remainingMs <= 0 ? 'late' : remainingMs <= WARN_MS || remainingMs < totalMs * WARN_SHARE ? 'warn' : 'ok';
  return {
    tone,
    remainingMs,
    progress: Math.min(1, Math.max(0, (now.getTime() - created) / totalMs)),
    clock: formatClock(remainingMs),
    lateMinutes: Math.max(1, Math.ceil(-remainingMs / 60_000)),
  };
}
