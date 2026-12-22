import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

const field =
  'w-full rounded-input border border-border bg-white px-3.5 text-ink placeholder:text-muted/70 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 disabled:bg-canvas disabled:text-muted aria-[invalid=true]:border-danger';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(field, 'h-10 pointer-coarse:h-12', className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(field, 'min-h-20 py-2', className)} {...props} />;
}

/** Native select: keyboard, screen reader and mobile pickers work everywhere. */
export function Select({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(field, 'h-10 pr-8 pointer-coarse:h-12', className)} {...props} />;
}

export function Label({ className, ...props }: ComponentProps<'label'>) {
  return <label className={cn('text-ink text-sm font-medium', className)} {...props} />;
}
