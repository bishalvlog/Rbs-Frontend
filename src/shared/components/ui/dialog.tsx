import { X } from 'lucide-react';
import { Dialog as D } from 'radix-ui';
import type { ComponentProps, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

interface ContentProps extends Omit<ComponentProps<typeof D.Content>, 'title'> {
  title: ReactNode;
  description?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** Bottom sheet on phones (cart, KOT details). */
  sheet?: boolean;
}

const sizes = { sm: 'max-w-[400px]', md: 'max-w-[600px]', lg: 'max-w-[800px]', xl: 'max-w-5xl' };

export function DialogContent({ title, description, size = 'md', sheet, className, children, ...props }: ContentProps) {
  const { t } = useTranslation();
  return (
    <D.Portal>
      <D.Overlay className="bg-ink/40 data-[state=open]:animate-in fixed inset-0 z-40" />
      <D.Content
        className={cn(
          'fixed z-50 flex max-h-[92dvh] w-full flex-col overflow-hidden bg-white shadow-xl focus:outline-none',
          sheet
            ? 'tablet:top-1/2 tablet:bottom-auto tablet:left-1/2 tablet:-translate-x-1/2 tablet:-translate-y-1/2 tablet:rounded-card rounded-t-card inset-x-0 bottom-0'
            : 'rounded-card top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2',
          sizes[size],
          className,
        )}
        {...(description ? {} : { 'aria-describedby': undefined })}
        {...props}
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-3">
          <div>
            <D.Title className="font-display text-lg font-semibold">{title}</D.Title>
            {description && <D.Description className="text-muted mt-1 text-sm">{description}</D.Description>}
          </div>
          <D.Close className="text-muted hover:bg-canvas tap-target -m-2.5 shrink-0" aria-label={t('Close')}>
            <X className="size-5" />
          </D.Close>
        </div>
        <div className="overflow-y-auto px-6 pt-1 pb-5">{children}</div>
      </D.Content>
    </D.Portal>
  );
}

export function DialogFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'border-divider bg-surface-muted -mx-6 mt-5 -mb-5 flex flex-wrap justify-end gap-2 border-t px-6 py-4',
        className,
      )}
      {...props}
    />
  );
}
