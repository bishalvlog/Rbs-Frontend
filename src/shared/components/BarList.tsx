import { useFormatMoney } from '@/shared/components/Money';

/**
 * Single-series horizontal bars in the accent orange on a light track (magnitude, not identity): labels and values in text ink,
 * bars thin with rounded ends. Each row is a list item so screen readers get label and value as text.
 */
export function BarList({
  rows,
  valueLabel,
}: {
  rows: { label: string; value: number; note?: string }[];
  valueLabel: string;
}) {
  const money = useFormatMoney();
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-3" aria-label={valueLabel}>
      {rows.map((r) => (
        <li key={r.label} className="text-sm">
          <div className="mb-1 flex justify-between gap-2">
            <span className="truncate">
              {r.label}
              {r.note && <span className="text-muted"> · {r.note}</span>}
            </span>
            <span className="font-medium tabular-nums">{money(r.value)}</span>
          </div>
          <div className="bg-neutral-tint h-2 rounded-full" aria-hidden>
            <div className="bg-accent h-2 rounded-full" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
