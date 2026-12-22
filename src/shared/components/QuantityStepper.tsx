import { Minus, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';

/** Minus, quantity, plus on a light track, with 44 px buttons (NFR-USE-01). */
export function QuantityStepper({
  value,
  onChange,
  min = 0,
  max = 999,
  label,
  className,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  label: string;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <div
      className={cn('bg-canvas inline-flex items-center rounded-[10px] p-0.5', className)}
      role="group"
      aria-label={label}
    >
      <button
        type="button"
        className="text-ink grid size-10 place-items-center rounded-[6px] hover:bg-white disabled:opacity-40 pointer-coarse:size-12"
        onClick={() => onChange(value - 1)}
        disabled={value <= min}
        aria-label={t('Decrease {{label}}', { label })}
      >
        <Minus className="size-4" />
      </button>
      <span className="min-w-8 text-center font-semibold tabular-nums" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className="text-ink grid size-10 place-items-center rounded-[6px] hover:bg-white disabled:opacity-40 pointer-coarse:size-12"
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label={t('Increase {{label}}', { label })}
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}
