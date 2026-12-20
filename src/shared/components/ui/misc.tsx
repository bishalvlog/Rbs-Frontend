import { Checkbox as C, Switch as S, Tooltip as T, DropdownMenu as M } from 'radix-ui';
import { Check } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import type { Tone } from '@/shared/constants/enums';

/** White card, 16 px radius, soft shadow (design brief). */
export function Card({ className, ...props }: ComponentProps<'section'>) {
  return <section className={cn('rounded-card shadow-card bg-white', className)} {...props} />;
}

export function CardHeader({
  title,
  actions,
  className,
}: {
  title: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-3 px-5 pt-5 pb-3', className)}>
      <h2 className="text-base font-semibold">{title}</h2>
      {actions}
    </div>
  );
}

/** Badge inks on their tints all pass 4.5:1 (see the token notes in tailwind.css). */
const tones: Record<Tone, string> = {
  neutral: 'bg-neutral-tint text-neutral-ink',
  info: 'bg-info-tint text-info',
  success: 'bg-success-tint text-success',
  warning: 'bg-warning-tint text-warning',
  danger: 'bg-danger-tint text-danger',
  primary: 'bg-primary-tint text-warning',
};

export function Badge({ tone = 'neutral', className, ...props }: ComponentProps<'span'> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs leading-none font-semibold whitespace-nowrap',
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}

export function Checkbox({ className, ...props }: ComponentProps<typeof C.Root>) {
  return (
    <C.Root
      className={cn(
        'border-switch-off data-[state=checked]:border-primary data-[state=checked]:bg-primary grid size-5 shrink-0 place-items-center rounded-[5px] border-2 bg-white',
        className,
      )}
      {...props}
    >
      <C.Indicator>
        <Check className="size-3.5 text-white" strokeWidth={3} />
      </C.Indicator>
    </C.Root>
  );
}

export function Switch({ className, ...props }: ComponentProps<typeof S.Root>) {
  return (
    <S.Root
      className={cn(
        'bg-switch-off data-[state=checked]:bg-success relative h-6 w-11 shrink-0 rounded-full transition-colors',
        className,
      )}
      {...props}
    >
      <S.Thumb className="block size-5 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[22px]" />
    </S.Root>
  );
}

export function Tooltip({ content, children }: { content: ReactNode; children: ReactNode }) {
  if (!content) return <>{children}</>;
  return (
    <T.Root>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content sideOffset={6} className="rounded-input bg-ink z-50 max-w-xs px-2 py-1 text-xs text-white shadow">
          {content}
        </T.Content>
      </T.Portal>
    </T.Root>
  );
}

export const TooltipProvider = T.Provider;

export const DropdownMenu = M.Root;
export const DropdownMenuTrigger = M.Trigger;

export function DropdownMenuContent({ className, ...props }: ComponentProps<typeof M.Content>) {
  return (
    <M.Portal>
      <M.Content
        sideOffset={6}
        align="end"
        className={cn('rounded-card border-border z-50 min-w-48 border bg-white p-1 shadow-lg', className)}
        {...props}
      />
    </M.Portal>
  );
}

export function DropdownMenuItem({ className, ...props }: ComponentProps<typeof M.Item>) {
  return (
    <M.Item
      className={cn(
        'rounded-input data-[highlighted]:bg-primary-tint flex h-10 cursor-pointer items-center gap-2 px-3 text-sm outline-none data-[disabled]:opacity-50',
        className,
      )}
      {...props}
    />
  );
}

export const DropdownMenuSeparator = () => <M.Separator className="bg-border my-1 h-px" />;

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('rounded-input bg-divider animate-pulse', className)} aria-hidden />;
}
