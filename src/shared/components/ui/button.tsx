import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { Slot } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/cn';

/**
 * Buttons (design brief): primary = the main action (orange, white text); dark = the strong secondary action on light
 * screens (Send to kitchen, Print); secondary = outline; danger / danger-outline = destructive.
 * Sizes: sm 32, md 40, lg 48, xl 56 px (xl for POS actions such as Settle). On touch screens sm and md grow to
 * 44 and 48 px so every tap target stays at least 44 px (NFR-USE-01).
 */
export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-input font-semibold whitespace-nowrap transition-colors select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-5 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-white hover:bg-primary-hover',
        dark: 'bg-dark text-white hover:bg-dark-hover',
        secondary: 'border border-border bg-white text-ink hover:bg-surface-muted',
        ghost: 'text-ink hover:bg-neutral-tint',
        danger: 'bg-danger text-white hover:bg-danger/90',
        'danger-outline': 'border border-danger/40 bg-white text-danger hover:bg-danger-tint',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        sm: 'h-8 px-3 text-sm pointer-coarse:h-11',
        md: 'h-10 px-4 text-sm pointer-coarse:h-12',
        lg: 'h-12 px-6 text-base',
        xl: 'h-14 px-8 text-lg',
        icon: 'size-10 pointer-coarse:size-12',
        'icon-lg': 'size-12',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps extends ComponentProps<'button'>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

export function Button({
  className,
  variant,
  size,
  asChild,
  loading,
  disabled,
  children,
  type,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : 'button';
  return (
    <Comp
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      type={asChild ? undefined : (type ?? 'button')}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading && <Loader2 className="animate-spin" aria-hidden />}
          {children}
        </>
      )}
    </Comp>
  );
}
