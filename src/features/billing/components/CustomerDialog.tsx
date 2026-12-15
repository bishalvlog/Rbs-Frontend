import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { BillDto, CustomerDto } from '@/api/types';
import { CustomerPicker } from '@/shared/components/CustomerPicker';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/shared/components/ui/dialog';
import { Input, Label } from '@/shared/components/ui/input';
import { useSetBillCustomer } from '../hooks';

/** Attach a customer (loyalty, credit) and the buyer's name and PAN for the tax invoice (FR-BIL-03). */
export function CustomerDialog({ bill, onClose }: { bill: BillDto; onClose: () => void }) {
  const { t } = useTranslation();
  const save = useSetBillCustomer(bill.billId);
  const [customer, setCustomer] = useState<CustomerDto | null>(
    bill.customerId ? ({ customerId: bill.customerId, fullName: bill.customerName ?? '', phone: '', loyaltyPoints: bill.customerLoyaltyPoints, creditOutstanding: 0 } as CustomerDto) : null,
  );
  const [buyerName, setBuyerName] = useState(bill.buyerName ?? '');
  const [buyerPan, setBuyerPan] = useState(bill.buyerPan ?? '');
  const panValid = buyerPan === '' || /^\d{9}$/.test(buyerPan);

  const submit = async () => {
    try {
      await save.mutateAsync({ customerId: customer?.customerId ?? null, buyerName: buyerName.trim() || customer?.fullName || null, buyerPan: buyerPan || customer?.panNo || null });
      notify.success(t('Customer saved on the bill'));
      onClose();
    } catch (e) {
      showProblem(e);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="md" title={t('Customer and buyer PAN')}>
        <div className="space-y-4">
          <CustomerPicker value={customer} onChange={(c) => { setCustomer(c); if (c) { setBuyerName(c.fullName); setBuyerPan(c.panNo ?? ''); } }} />
          <div className="grid gap-3 tablet:grid-cols-2">
            <div className="space-y-1"><Label htmlFor="buyer-name">{t('Buyer name on invoice')}</Label><Input id="buyer-name" value={buyerName} maxLength={150} onChange={(e) => setBuyerName(e.target.value)} /></div>
            <div className="space-y-1">
              <Label htmlFor="buyer-pan">{t('Buyer PAN')}</Label>
              <Input id="buyer-pan" inputMode="numeric" value={buyerPan} maxLength={9} onChange={(e) => setBuyerPan(e.target.value.replace(/\D/g, ''))} aria-invalid={!panValid} />
              {!panValid && <p className="text-xs text-danger">{t('PAN is 9 digits')}</p>}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>{t('Cancel')}</Button>
          <Button disabled={!panValid} loading={save.isPending} onClick={() => void submit()}>{t('Save')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
