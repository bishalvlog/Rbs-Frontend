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

const sizes = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-5xl' };

export function DialogContent({ title, description, size = 'md', sheet, className, children, ...props }: ContentProps) {
  const { t } = useTranslation();
  return (
    <D.Portal>
      <D.Overlay className="bg-ink/40 data-[state=open]:animate-in fixed inset-0 z-40" />
      <D.Content
        className={cn(
          'fixed z-50 flex max-h-[92dvh] w-full flex-col overflow-hidden bg-white shadow-xl focus:outline-none',
          sheet
            ? 'tablet:top-1/2 tablet:bottom-auto tablet:left-1/2 tablet:-translate-x-1/2 tablet:-translate-y-1/2 tablet:rounded-[8px] inset-x-0 bottom-0 rounded-t-[8px]'
            : 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[8px]',
          sizes[size],
          className,
        )}
        {...(description ? {} : { 'aria-describedby': undefined })}
        {...props}
      >
        <div className="border-border flex items-start justify-between gap-4 border-b px-5 py-4">
          <div>
            <D.Title className="text-lg font-semibold">{title}</D.Title>
            {description && <D.Description className="text-muted mt-1 text-sm">{description}</D.Description>}
          </div>
          <D.Close
            className="text-muted hover:bg-canvas -m-2.5 grid size-11 shrink-0 place-items-center rounded-[6px]"
            aria-label={t('Close')}
          >
            <X className="size-5" />
          </D.Close>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </D.Content>
    </D.Portal>
  );
}

export function DialogFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'border-border bg-canvas -mx-5 mt-4 -mb-4 flex flex-wrap justify-end gap-2 border-t px-5 py-3',
        className,
      )}
      {...props}
    />
  );
}
