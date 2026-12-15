import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { BillDto, PaymentMethod } from '@/api/types';
import { Money } from '@/shared/components/Money';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/shared/components/ui/dialog';
import { Input, Label, Select, Textarea } from '@/shared/components/ui/input';
import { NEEDS_REFERENCE, PAYMENT_METHODS } from '@/shared/constants/enums';
import { useRefund } from '../hooks';
import { refundSchema } from '../schemas';

/** Full or partial refund with a reason; issues a credit note (FR-PAY-04, gap C4). */
export function RefundDialog({ bill, onClose }: { bill: BillDto; onClose: () => void }) {
  const { t } = useTranslation();
  const refund = useRefund(bill.billId);
  const [amount, setAmount] = useState(String(bill.refundableAmount));
  const [reason, setReason] = useState('');
  const [method, setMethod] = useState<PaymentMethod | ''>('');
  const [reference, setReference] = useState('');
  const parsed = refundSchema(bill.refundableAmount).safeParse({ amount, reason });
  const errors = parsed.success ? {} : Object.fromEntries(parsed.error.issues.map((i) => [i.path[0], i.message]));

  const submit = async () => {
    if (!parsed.success) return;
    try {
      await refund.mutateAsync({ amount: Number(amount), reason: reason.trim(), method: method || null, referenceNo: reference.trim() || null });
      notify.success(t('Refund recorded'), t('A credit note was issued.'));
      onClose();
    } catch (e) {
      showProblem(e);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" title={t('Refund invoice {{no}}', { no: bill.invoiceNo })} description={<>{t('Refundable')}: <Money value={bill.refundableAmount} /></>}>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="refund-amount">{t('Amount')}</Label>
            <Input id="refund-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={!!errors.amount} />
            {errors.amount && <p className="text-xs text-danger">{t(errors.amount)}</p>}
          </div>
          <div className="space-y-1">
            <Label htmlFor="refund-method">{t('Refund method')}</Label>
            <Select id="refund-method" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod | '')}>
              <option value="">{t('Same as the main payment')}</option>
              {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{t(m)}</option>)}
            </Select>
          </div>
          {method && NEEDS_REFERENCE.includes(method) && (
            <div className="space-y-1">
              <Label htmlFor="refund-ref">{t('Reference no.')}</Label>
              <Input id="refund-ref" value={reference} onChange={(e) => setReference(e.target.value)} />
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor="refund-reason">{t('Reason')}</Label>
            <Textarea id="refund-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} aria-invalid={!!reason && !!errors.reason} />
          </div>
          <p className="text-xs text-muted">{t('Needs refund permission or a manager PIN. A full refund also reverses loyalty points.')}</p>
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>{t('Cancel')}</Button>
          <Button variant="danger" disabled={!parsed.success} loading={refund.isPending} onClick={() => void submit()}>{t('Refund')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
