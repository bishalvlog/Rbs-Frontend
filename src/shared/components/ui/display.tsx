import { Dialog as D } from 'radix-ui';
import { X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';
import { apiAssetUrl } from '@/shared/lib/outletImages';

/** KPI card: small label, large number in the display font, an optional coloured note (trend, occupancy). */
export function StatCard({
  label,
  value,
  note,
  tone = 'muted',
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  note?: ReactNode;
  tone?: 'muted' | 'success' | 'danger' | 'warning';
  className?: string;
}) {
  const toneClass = { muted: 'text-muted', success: 'text-success', danger: 'text-danger', warning: 'text-warning' }[
    tone
  ];
  return (
    <div className={cn('shadow-card rounded-card flex flex-col gap-2 bg-white p-5', className)}>
      <div className="text-muted text-[13px] font-medium">{label}</div>
      <div className="font-display text-2xl leading-tight font-semibold tracking-tight tabular-nums">{value}</div>
      {note != null && <div className={cn('text-[13px] font-semibold', toneClass)}>{note}</div>}
    </div>
  );
}

/** Thin progress / level bar with an accessible value. `value` and `max` are numbers; the fill is clamped to 0-100%. */
export function ProgressBar({
  value,
  max = 100,
  label,
  tone = 'accent',
  className,
}: {
  value: number;
  max?: number;
  label: string;
  tone?: 'accent' | 'success' | 'warning' | 'danger' | 'dark';
  className?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const fill = {
    accent: 'bg-accent',
    success: 'bg-success',
    warning: 'bg-warning',
    danger: 'bg-danger',
    dark: 'bg-sidebar-raised',
  }[tone];
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={cn('bg-neutral-tint h-2 overflow-hidden rounded-full', className)}
    >
      <div className={cn('h-full rounded-full', fill)} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Up to two initials of a name ("Sita Gurung" -> "SG"); works for Devanagari names too. */
export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => [...w][0]!.toLocaleUpperCase())
    .join('');

/** Round avatar with initials (decorative: the name is always shown next to it). */
export function Avatar({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const url = apiAssetUrl(src);
  if (url && failed !== url)
    return (
      <img
        src={url}
        alt=""
        aria-hidden
        onError={() => setFailed(url)}
        className={cn('bg-sidebar-raised size-9 shrink-0 rounded-full object-cover', className)}
      />
    );
  return (
    <span
      aria-hidden
      className={cn(
        'bg-sidebar-raised grid size-9 shrink-0 place-items-center rounded-full text-[13px] font-semibold text-white',
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

/**
 * Right-hand side panel (drawer) as a modal dialog: slides over the page on every screen size, focus trapped,
 * Escape and the close button dismiss it. For panels that stay beside the content on wide screens, use a plain aside.
 */
export function SidePanel({
  open,
  onOpenChange,
  title,
  eyebrow,
  children,
  footer,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  /** Small text above the title ("Editing", "Indoor dining"). */
  eyebrow?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="bg-ink/40 fixed inset-0 z-40" />
        <D.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col bg-white shadow-xl focus:outline-none"
        >
          <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4">
            <div>
              {eyebrow && <div className="text-muted text-xs">{eyebrow}</div>}
              <D.Title className="font-display text-xl font-semibold">{title}</D.Title>
            </div>
            <D.Close className="text-muted hover:bg-neutral-tint tap-target -m-2" aria-label={t('Close')}>
              <X className="size-5" />
            </D.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-4">{children}</div>
          {footer && <div className="border-divider flex flex-wrap justify-end gap-2 border-t px-6 py-4">{footer}</div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
