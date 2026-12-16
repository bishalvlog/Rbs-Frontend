import type { FormEvent, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogFooter } from './ui/dialog';

/**
 * Dialog with a form, Cancel and Save: the shape of every settings editor. `unchanged` (an edit whose form is not
 * dirty) disables Save, and a submit while saving or unchanged (Enter in a field) is dropped, so neither a duplicate
 * nor an empty save reaches the API.
 */
export function FormDialog({
  title,
  size = 'lg',
  pending,
  unchanged,
  onSubmit,
  onClose,
  children,
  submitLabel,
}: {
  title: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  pending?: boolean;
  unchanged?: boolean;
  onSubmit: (e: FormEvent) => void;
  onClose: () => void;
  children: ReactNode;
  submitLabel?: string;
}) {
  const { t } = useTranslation();
  const submit = (e: FormEvent) => {
    if (pending || unchanged) {
      e.preventDefault();
      return;
    }
    onSubmit(e);
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size={size} title={title}>
        <form onSubmit={submit} noValidate>
          {children}
          <DialogFooter>
            <Button variant="secondary" onClick={onClose}>
              {t('Cancel')}
            </Button>
            <Button type="submit" loading={pending} disabled={unchanged}>
              {submitLabel ?? t('Save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
