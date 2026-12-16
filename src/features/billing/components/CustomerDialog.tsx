import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { BillDto, CustomerDto } from '@/api/types';
import { CustomerPicker } from '@/shared/components/CustomerPicker';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/shared/components/ui/dialog';
import { Input, Label } from '@/shared/components/ui/input';
import { useSetBillCustomer } from '../hooks';
import { BILL_LIMITS, buyerPanValid } from '../schemas';

/** Attach a customer (loyalty, credit) and the buyer's name and PAN for the tax invoice (FR-BIL-03). */
export function CustomerDialog({ bill, onClose }: { bill: BillDto; onClose: () => void }) {
  const { t } = useTranslation();
  const save = useSetBillCustomer(bill.billId);
  const [customer, setCustomer] = useState<CustomerDto | null>(
    bill.customerId
      ? ({
          customerId: bill.customerId,
          fullName: bill.customerName ?? '',
          phone: '',
          loyaltyPoints: bill.customerLoyaltyPoints,
          creditOutstanding: 0,
        } as CustomerDto)
      : null,
  );
  const [buyerName, setBuyerName] = useState(bill.buyerName ?? '');
  const [buyerPan, setBuyerPan] = useState(bill.buyerPan ?? '');
  const panValid = buyerPanValid(buyerPan);
  const body = {
    customerId: customer?.customerId ?? null,
    buyerName: buyerName.trim() || customer?.fullName || null,
    buyerPan: buyerPan || customer?.panNo || null,
  };
  // nothing to save when the bill already has exactly this customer, name and PAN
  const unchanged =
    body.customerId === (bill.customerId ?? null) &&
    body.buyerName === (bill.buyerName ?? null) &&
    body.buyerPan === (bill.buyerPan ?? null);

  const submit = async () => {
    if (!panValid || unchanged || save.isPending) return;
    try {
      await save.mutateAsync(body);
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
          <CustomerPicker
            value={customer}
            onChange={(c) => {
              setCustomer(c);
              if (c) {
                setBuyerName(c.fullName);
                setBuyerPan(c.panNo ?? '');
              }
            }}
          />
          <div className="tablet:grid-cols-2 grid gap-3">
            <div className="space-y-1">
              <Label htmlFor="buyer-name">{t('Buyer name on invoice')}</Label>
              <Input
                id="buyer-name"
                value={buyerName}
                maxLength={BILL_LIMITS.buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="buyer-pan">{t('Buyer PAN')}</Label>
              <Input
                id="buyer-pan"
                inputMode="numeric"
                value={buyerPan}
                maxLength={9}
                onChange={(e) => setBuyerPan(e.target.value.replace(/\D/g, ''))}
                aria-invalid={!panValid}
              />
              {!panValid && <p className="text-danger text-xs">{t('PAN is 9 digits')}</p>}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button disabled={!panValid || unchanged} loading={save.isPending} onClick={() => void submit()}>
            {t('Save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
