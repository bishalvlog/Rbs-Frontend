import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/shared/components/ui/dialog';
import { Input, Label } from '@/shared/components/ui/input';
import { useEmailBill, useSmsBill } from '../hooks';

/** Email the PDF invoice or text a link to it (FR-BIL-08). */
export function SendDialog({ billId, channel, initial, onClose }: { billId: number; channel: 'email' | 'sms'; initial?: string; onClose: () => void }) {
  const { t } = useTranslation();
  const email = useEmailBill(billId);
  const sms = useSmsBill(billId);
  const [to, setTo] = useState(initial ?? '');
  const valid = channel === 'email' ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) : /^[0-9+]{7,20}$/.test(to);
  const send = async () => {
    try {
      if (channel === 'email') await email.mutateAsync(to);
      else await sms.mutateAsync(to);
      notify.success(channel === 'email' ? t('Invoice emailed') : t('Invoice link sent by SMS'));
      onClose();
    } catch (e) {
      showProblem(e);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" title={channel === 'email' ? t('Email invoice') : t('Send invoice by SMS')}>
        <div className="space-y-1">
          <Label htmlFor="send-to">{channel === 'email' ? t('Email address') : t('Mobile number')}</Label>
          <Input id="send-to" type={channel === 'email' ? 'email' : 'tel'} value={to} onChange={(e) => setTo(e.target.value.trim())} aria-invalid={!!to && !valid} autoFocus />
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>{t('Cancel')}</Button>
          <Button disabled={!valid} loading={email.isPending || sms.isPending} onClick={() => void send()}>{t('Send')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
