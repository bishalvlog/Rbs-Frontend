import { formatBs, localDateTime, localIsoDate, toBs } from '@/shared/lib/dates';
import { cn } from '@/shared/lib/cn';

/** A date in BS and AD (NFR-CMP-02). */
export function DualDate({
  value,
  withTime,
  className,
}: {
  value: string | Date | null | undefined;
  withTime?: boolean;
  className?: string;
}) {
  if (!value) return <span className="text-muted">—</span>;
  const bs = formatBs(toBs(value));
  const ad = withTime ? localDateTime(value) : localIsoDate(value);
  return (
    <span className={cn('tabular-nums', className)}>
      {bs} <span className="text-muted text-xs">BS</span>
      <span className="text-muted block text-xs">{ad} AD</span>
    </span>
  );
}
