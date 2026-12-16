import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogFooter } from './ui/dialog';
import { Label, Textarea } from './ui/input';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  /** Asks for a reason (voids, refunds, cancellations); the confirm button stays disabled until one is typed. */
  requireReason?: boolean;
  children?: ReactNode;
  onConfirm: (reason: string) => Promise<unknown> | void;
}

/** Confirms destructive actions and collects a reason when the business rule needs one. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  danger,
  requireReason,
  children,
  onConfirm,
}: Props) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  // CancelOrder / VoidBill / VoidItem validators need a reason of at most 200 (the 3-character minimum is the app's rule)
  const valid = !requireReason || reason.trim().length >= 3;
  const sending = useRef(false);

  const confirm = async () => {
    if (!valid || sending.current) return;
    sending.current = true;
    setBusy(true);
    try {
      await onConfirm(reason.trim());
      setReason('');
      onOpenChange(false);
    } catch {
      // the caller shows the problem; keep the dialog open so the user can retry
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setReason('');
        onOpenChange(o);
      }}
    >
      <DialogContent size="sm" title={title} description={description}>
        {children}
        {requireReason && (
          <div className="space-y-1">
            <Label htmlFor="confirm-reason">{t('Reason')}</Label>
            <Textarea
              id="confirm-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={200}
              autoFocus
            />
            <p className="text-muted text-xs">{t('At least 3 characters. The reason is kept in the audit log.')}</p>
          </div>
        )}
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {t('Cancel')}
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            disabled={!valid}
            loading={busy}
            onClick={() => void confirm()}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
