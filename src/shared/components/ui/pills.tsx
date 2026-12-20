import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

export interface PillOption<T extends string> {
  value: T;
  label: ReactNode;
  /** Shown after the label, e.g. a count ("Paid 4"). */
  count?: number;
}

/**
 * Filter pills (design brief "chips"): a row of toggle buttons, the active one filled dark green. Single choice;
 * each pill is a button with aria-pressed, so it works with keyboard, touch and screen readers.
 */
export function FilterPills<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: readonly PillOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Accessible name of the group. */
  label: string;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn('flex flex-wrap gap-2', className)}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={cn(
              'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors',
              on ? 'border-dark bg-dark text-white' : 'border-border text-ink hover:bg-surface-muted bg-white',
            )}
          >
            {o.label}
            {o.count != null && (
              <span className={cn('tabular-nums', on ? 'text-sidebar-ink' : 'text-muted')}>{` ${o.count}`}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Segmented control (Today / Week / Month): one grey track, the chosen segment raised in white (44 px segments). */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: readonly PillOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn('bg-segment rounded-input inline-flex p-1', className)}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={cn(
              'min-h-11 rounded-[9px] px-4 text-sm font-semibold transition-colors',
              on ? 'text-ink bg-white shadow-sm' : 'text-muted hover:text-ink',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
