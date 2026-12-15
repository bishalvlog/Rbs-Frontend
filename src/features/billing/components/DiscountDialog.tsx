import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { BillDto } from '@/api/types';
import { Money } from '@/shared/components/Money';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/shared/components/ui/dialog';
import { Input, Label, Select } from '@/shared/components/ui/input';
import { Checkbox } from '@/shared/components/ui/misc';
import { Tabs, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { useOutletSettings } from '@/shared/hooks/useOutletSettings';
import { discountValue, previewBill } from '@/shared/lib/billCalc';
import { dec } from '@/shared/lib/decimal';
import { useApplyDiscount, useDiscountSchemes } from '../hooks';

type Kind = 'Percentage' | 'FlatAmount' | 'Scheme' | 'Coupon';

/**
 * Discount (FR-BIL-05, gaps I4 and I5): percentage or flat, a scheme or a coupon code, on the bill or on chosen items,
 * plus loyalty points. Shows a live preview with the backend's rule; over the approval limit a manager PIN is asked.
 */
export function DiscountDialog({ bill, onClose }: { bill: BillDto; onClose: () => void }) {
  const { t } = useTranslation();
  const schemes = useDiscountSchemes();
  const settings = useOutletSettings();
  const apply = useApplyDiscount(bill.billId);
  const [kind, setKind] = useState<Kind>('Percentage');
  const [value, setValue] = useState('');
  const [schemeId, setSchemeId] = useState('');
  const [coupon, setCoupon] = useState('');
  const [scope, setScope] = useState<'Bill' | 'Items'>('Bill');
  const [items, setItems] = useState<number[]>([]);
  const [points, setPoints] = useState('0');

  const scheme = schemes.data?.find((s) => String(s.discountId) === schemeId);
  const pointValue = settings.data?.loyaltyPointValue ?? 1;
  const maxPoints = bill.customerId ? bill.customerLoyaltyPoints : 0;
  const pts = Math.min(Math.max(Number(points) || 0, 0), maxPoints);

  const preview = useMemo(() => {
    const isPct = kind === 'Percentage' || (kind === 'Scheme' && scheme?.discountType === 'Percentage');
    const raw = kind === 'Scheme' ? (scheme?.value ?? 0) : kind === 'Coupon' ? 0 : Number(value) || 0;
    const lines = bill.items.map((i) => ({ amount: i.amount, serviceChargeable: i.isServiceChargeable, vatable: i.taxId != null, itemDiscount: 0 as number | ReturnType<typeof dec> }));
    let billDisc = dec(0);
    if (scope === 'Items') {
      const chosen = bill.items.filter((i) => items.includes(i.billItemId));
      const base = chosen.reduce((s, i) => s + i.amount, 0);
      const total = raw > 0 && base > 0 ? discountValue(isPct, raw, base, scheme?.maxDiscountAmount) : dec(0);
      bill.items.forEach((i, n) => {
        if (items.includes(i.billItemId)) lines[n]!.itemDiscount = total.times(i.amount).div(base).toDecimalPlaces(2);
      });
    } else if (raw > 0) {
      billDisc = discountValue(isPct, raw, bill.subTotal, scheme?.maxDiscountAmount);
    }
    billDisc = billDisc.plus(dec(pts).times(pointValue));
    return previewBill(lines, billDisc, { serviceChargePct: bill.serviceChargeRate, vatPct: bill.vatRate });
  }, [kind, value, scheme, scope, items, bill, pts, pointValue]);

  const valid =
    (kind === 'Coupon' ? coupon.trim().length > 0 : kind === 'Scheme' ? !!scheme : pts > 0 || Number(value) > 0) &&
    (kind !== 'Percentage' || Number(value) <= 100) &&
    (scope === 'Bill' || items.length > 0 || kind === 'Coupon');

  const submit = async () => {
    try {
      await apply.mutateAsync({
        scope,
        discountId: kind === 'Scheme' ? Number(schemeId) : null,
        couponCode: kind === 'Coupon' ? coupon.trim() : null,
        discountType: kind === 'Percentage' || kind === 'FlatAmount' ? kind : null,
        value: kind === 'Percentage' || kind === 'FlatAmount' ? Number(value) || 0 : null,
        billItemIds: scope === 'Items' ? items : null,
        redeemPoints: pts,
        rowVersion: bill.rowVersion,
      });
      notify.success(t('Discount applied'));
      onClose();
    } catch (e) {
      showProblem(e);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={t('Discount')} description={t('Over {{pct}}% needs a manager PIN.', { pct: settings.data?.discountApprovalLimitPct ?? 10 })}>
        <div className="grid gap-4 tablet:grid-cols-[1fr_240px]">
          <div className="space-y-4">
            <Tabs value={kind} onValueChange={(v) => setKind(v as Kind)}>
              <TabsList>
                <TabsTrigger value="Percentage">%</TabsTrigger>
                <TabsTrigger value="FlatAmount">{t('Flat')}</TabsTrigger>
                <TabsTrigger value="Scheme">{t('Scheme')}</TabsTrigger>
                <TabsTrigger value="Coupon">{t('Coupon')}</TabsTrigger>
              </TabsList>
            </Tabs>
            {(kind === 'Percentage' || kind === 'FlatAmount') && (
              <div className="space-y-1">
                <Label htmlFor="disc-value">{kind === 'Percentage' ? t('Percent') : t('Amount (Rs)')}</Label>
                <Input id="disc-value" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} />
                <div className="flex gap-2 pt-1">
                  {(kind === 'Percentage' ? [5, 10, 15, 20] : [50, 100, 200, 500]).map((v) => (
                    <Button key={v} size="sm" variant="secondary" onClick={() => setValue(String(v))}>{kind === 'Percentage' ? `${v}%` : v}</Button>
                  ))}
                </div>
              </div>
            )}
            {kind === 'Scheme' && (
              <div className="space-y-1">
                <Label htmlFor="disc-scheme">{t('Discount scheme')}</Label>
                <Select id="disc-scheme" value={schemeId} onChange={(e) => setSchemeId(e.target.value)}>
                  <option value="">{t('Choose…')}</option>
                  {schemes.data?.filter((s) => !s.code).map((s) => (
                    <option key={s.discountId} value={s.discountId}>
                      {s.name} ({s.discountType === 'Percentage' ? `${s.value}%` : `Rs ${s.value}`}){s.requiresApproval ? ` · ${t('needs approval')}` : ''}
                    </option>
                  ))}
                </Select>
                {scheme && scheme.minBillAmount > 0 && <p className="text-xs text-muted">{t('Minimum bill')} <Money value={scheme.minBillAmount} /></p>}
              </div>
            )}
            {kind === 'Coupon' && (
              <div className="space-y-1">
                <Label htmlFor="disc-coupon">{t('Coupon code')}</Label>
                <Input id="disc-coupon" value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} autoComplete="off" />
              </div>
            )}
            {kind !== 'Coupon' && (
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">{t('Apply to')}</legend>
                <div className="flex gap-2">
                  <Button size="sm" variant={scope === 'Bill' ? 'primary' : 'secondary'} onClick={() => setScope('Bill')}>{t('Whole bill')}</Button>
                  <Button size="sm" variant={scope === 'Items' ? 'primary' : 'secondary'} onClick={() => setScope('Items')}>{t('Chosen items')}</Button>
                </div>
                {scope === 'Items' && (
                  <ul className="max-h-48 space-y-1 overflow-y-auto">
                    {bill.items.map((i) => (
                      <li key={i.billItemId}>
                        <label className="flex min-h-10 items-center gap-2 text-sm">
                          <Checkbox checked={items.includes(i.billItemId)} onCheckedChange={(v) => setItems((s) => (v ? [...s, i.billItemId] : s.filter((x) => x !== i.billItemId)))} />
                          <span className="flex-1">{i.name}</span>
                          <Money value={i.amount} />
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </fieldset>
            )}
            {maxPoints > 0 && (
              <div className="space-y-1">
                <Label htmlFor="disc-points">{t('Redeem loyalty points (has {{n}})', { n: maxPoints })}</Label>
                <Input id="disc-points" inputMode="numeric" value={points} onChange={(e) => setPoints(e.target.value.replace(/\D/g, ''))} />
                <p className="text-xs text-muted">{t('1 point = Rs {{v}}', { v: pointValue })}</p>
              </div>
            )}
          </div>
          <aside className="rounded-[8px] bg-canvas p-3 text-sm" aria-label={t('Preview')}>
            <h3 className="mb-2 font-semibold">{t('Preview')}</h3>
            {kind === 'Coupon' ? (
              <p className="text-muted">{t('The coupon is checked when you apply it.')}</p>
            ) : (
              <dl className="space-y-1">
                <div className="flex justify-between"><dt>{t('Discount')}</dt><dd><Money value={preview.discount.neg()} /></dd></div>
                <div className="flex justify-between"><dt>{t('Service charge')}</dt><dd><Money value={preview.serviceCharge} /></dd></div>
                <div className="flex justify-between"><dt>{t('VAT')}</dt><dd><Money value={preview.vat} /></dd></div>
                <div className="flex justify-between border-t border-border pt-1 font-semibold"><dt>{t('New total')}</dt><dd><Money value={preview.grandTotal} /></dd></div>
              </dl>
            )}
          </aside>
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>{t('Cancel')}</Button>
          <Button disabled={!valid} loading={apply.isPending} onClick={() => void submit()}>{t('Apply discount')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
