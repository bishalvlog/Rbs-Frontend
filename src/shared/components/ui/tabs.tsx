import { Tabs as T } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

export const Tabs = T.Root;

/**
 * Tab list: underlined tabs by default; `segmented` draws the design's grey track with the active tab raised in
 * white (sign-in method, Dine-in / Takeaway / Delivery).
 */
export function TabsList({
  className,
  variant = 'underline',
  ...props
}: ComponentProps<typeof T.List> & { variant?: 'underline' | 'segmented' }) {
  return (
    <T.List
      data-variant={variant}
      className={cn(
        'group/tabs flex gap-1 overflow-x-auto',
        variant === 'underline' ? 'border-divider border-b' : 'bg-segment rounded-input p-1',
        className,
      )}
      {...props}
    />
  );
}

export function TabsTrigger({ className, ...props }: ComponentProps<typeof T.Trigger>) {
  return (
    <T.Trigger
      className={cn(
        'text-muted hover:text-ink h-11 shrink-0 px-4 text-sm font-semibold',
        // underline
        'group-data-[variant=underline]/tabs:data-[state=active]:border-primary group-data-[variant=underline]/tabs:data-[state=active]:text-primary group-data-[variant=underline]/tabs:-mb-px group-data-[variant=underline]/tabs:border-b-2 group-data-[variant=underline]/tabs:border-transparent',
        // segmented
        'group-data-[variant=segmented]/tabs:data-[state=active]:text-ink group-data-[variant=segmented]/tabs:h-10 group-data-[variant=segmented]/tabs:flex-1 group-data-[variant=segmented]/tabs:rounded-[9px] group-data-[variant=segmented]/tabs:data-[state=active]:bg-white group-data-[variant=segmented]/tabs:data-[state=active]:shadow-sm',
        className,
      )}
      {...props}
    />
  );
}

export function TabsContent({ className, ...props }: ComponentProps<typeof T.Content>) {
  return <T.Content className={cn('pt-4 focus-visible:outline-none', className)} {...props} />;
}
