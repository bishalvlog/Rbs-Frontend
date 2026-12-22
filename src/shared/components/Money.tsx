import type { DecimalInput } from '@/shared/lib/decimal';
import { formatMoney } from '@/shared/lib/money';
import { cn } from '@/shared/lib/cn';
import { useUiStore } from '@/stores/uiStore';

/** NPR amount, e.g. "Rs 2,237.00"; Nepali digits when the user turned them on. */
export function Money({
  value,
  className,
  signed,
}: {
  value: DecimalInput | null | undefined;
  className?: string;
  signed?: boolean;
}) {
  const nepali = useUiStore((s) => s.language === 'ne' && s.nepaliDigits);
  return (
    <span className={cn('whitespace-nowrap tabular-nums', className)}>
      {formatMoney(value, { nepaliDigits: nepali, signed })}
    </span>
  );
}

export function useFormatMoney() {
  const nepali = useUiStore((s) => s.language === 'ne' && s.nepaliDigits);
  return (v: DecimalInput | null | undefined) => formatMoney(v, { nepaliDigits: nepali });
}
