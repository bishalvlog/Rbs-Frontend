import { Delete } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';

interface Props {
  value: string;
  onChange: (value: string) => void;
  allowDecimal?: boolean;
  maxLength?: number;
  className?: string;
  /** Accessible name of the field the keypad types into. */
  label: string;
}

/** On-screen keypad for quantity, cash tendered and PIN on touch devices. */
export function NumericKeypad({ value, onChange, allowDecimal, maxLength = 10, className, label }: Props) {
  const { t } = useTranslation();
  const press = (key: string) => {
    if (key === 'back') return onChange(value.slice(0, -1));
    if (key === 'clear') return onChange('');
    if (key === '.' && (!allowDecimal || value.includes('.'))) return;
    if (value.length >= maxLength) return;
    if (allowDecimal && value.includes('.') && value.split('.')[1]!.length >= 2) return;
    onChange(value === '0' && key !== '.' ? key : value + key);
  };
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', allowDecimal ? '.' : 'clear', '0', 'back'];
  return (
    <div
      className={cn('grid grid-cols-3 gap-2', className)}
      role="group"
      aria-label={t('Keypad for {{label}}', { label })}
    >
      {keys.map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => press(k)}
          className="rounded-input border-border hover:bg-primary-tint active:bg-primary-tint h-14 border bg-white text-xl font-semibold tabular-nums"
          aria-label={k === 'back' ? t('Delete last digit') : k === 'clear' ? t('Clear') : k}
        >
          {k === 'back' ? <Delete className="mx-auto size-6" /> : k === 'clear' ? 'C' : k}
        </button>
      ))}
    </div>
  );
}
