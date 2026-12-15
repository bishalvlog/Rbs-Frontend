import type { FormEvent, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogFooter } from './ui/dialog';

/** Dialog with a form, Cancel and Save: the shape of every settings editor. */
export function FormDialog({ title, size = 'lg', pending, onSubmit, onClose, children, submitLabel }: {
  title: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  pending?: boolean;
  onSubmit: (e: FormEvent) => void;
  onClose: () => void;
  children: ReactNode;
  submitLabel?: string;
}) {
  const { t } = useTranslation();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size={size} title={title}>
        <form onSubmit={onSubmit} noValidate>
          {children}
          <DialogFooter>
            <Button variant="secondary" onClick={onClose}>{t('Cancel')}</Button>
            <Button type="submit" loading={pending}>{submitLabel ?? t('Save')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
