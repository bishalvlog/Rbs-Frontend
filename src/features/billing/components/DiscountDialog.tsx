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
import { discountPreview } from '../discountPreview';
import { useApplyDiscount, useDiscountSchemes } from '../hooks';
import { BILL_LIMITS, checkDiscount, type DiscountKind } from '../schemas';

type Kind = DiscountKind;

/**
 * Discount (FR-BIL-05, gaps I4 and I5): percentage or flat, a scheme or a coupon code, on the bill or on chosen items,
 * plus loyalty points. Shows a live preview with the backend's rule; over the approval limit a manager PIN is asked.
 * An applied discount can be removed: the backend clears a discount sent with value 0.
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

  // points only go on the whole bill; the backend ignores them (or rejects them) for item discounts
  const redeem = scope === 'Bill' ? pts : 0;

  const preview = useMemo(() => {
    const isPercentage = kind === 'Percentage' || (kind === 'Scheme' && scheme?.discountType === 'Percentage');
    const raw = kind === 'Scheme' ? (scheme?.value ?? 0) : kind === 'Coupon' ? 0 : Math.max(Number(value) || 0, 0);
    return discountPreview(bill, {
      scope,
      isPercentage,
      value: raw,
      cap: scheme?.maxDiscountAmount,
      billItemIds: items,
      points: redeem,
      pointValue,
    });
  }, [kind, value, scheme, scope, items, bill, redeem, pointValue]);

  // checked here first: a request the API would reject (over 100%, no items, long coupon) never leaves the browser
  const check = checkDiscount({
    kind,
    value,
    coupon,
    hasScheme: !!scheme,
    scope,
    itemCount: items.length,
    redeem,
  });
  const valid = check.valid;
  // a coupon is a scheme by code: it is sent on the whole bill and an item scheme picks its own lines
  const sendScope = kind === 'Coupon' ? 'Bill' : scope;

  const discountedItems = bill.items.filter((i) => i.discountAmount > 0).map((i) => i.billItemId);
  const hasBillDiscount = bill.billDiscountAmount > 0 || bill.loyaltyPointsRedeemed > 0;
  const [removing, setRemoving] = useState(false);

  /** Clears the bill discount (and redeemed points), then the item discounts: the backend clears what is sent with value 0. */
  const remove = async () => {
    setRemoving(true);
    try {
      let rowVersion = bill.rowVersion;
      const zero = {
        discountId: null,
        couponCode: null,
        discountType: 'FlatAmount' as const,
        value: 0,
        redeemPoints: 0,
      };
      if (hasBillDiscount)
        rowVersion = (await apply.mutateAsync({ ...zero, scope: 'Bill', billItemIds: null, rowVersion })).rowVersion;
      if (discountedItems.length)
        await apply.mutateAsync({ ...zero, scope: 'Items', billItemIds: discountedItems, rowVersion });
      notify.success(t('Discount removed'));
      onClose();
    } catch (e) {
      showProblem(e);
    } finally {
      setRemoving(false);
    }
  };

  const submit = async () => {
    if (!valid || apply.isPending) return;
    try {
      await apply.mutateAsync({
        scope: sendScope,
        discountId: kind === 'Scheme' ? Number(schemeId) : null,
        couponCode: kind === 'Coupon' ? coupon.trim() : null,
        discountType: kind === 'Percentage' || kind === 'FlatAmount' ? kind : null,
        value: kind === 'Percentage' || kind === 'FlatAmount' ? Number(value) || 0 : null,
        billItemIds: sendScope === 'Items' ? items : null,
        redeemPoints: redeem,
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
      <DialogContent
        size="lg"
        title={t('Discount')}
        description={t('Over {{pct}}% needs a manager PIN.', { pct: settings.data?.discountApprovalLimitPct ?? 10 })}
      >
        <div className="tablet:grid-cols-[1fr_240px] grid gap-4">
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
                <Input
                  id="disc-value"
                  inputMode="decimal"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  aria-invalid={!!check.errors.value}
                  aria-describedby={check.errors.value ? 'disc-value-err' : undefined}
                />
                {check.errors.value && (
                  <p id="disc-value-err" className="text-danger text-xs">
                    {t(check.errors.value)}
                  </p>
                )}
                <div className="flex gap-2 pt-1">
                  {(kind === 'Percentage' ? [5, 10, 15, 20] : [50, 100, 200, 500]).map((v) => (
                    <Button key={v} size="sm" variant="secondary" onClick={() => setValue(String(v))}>
                      {kind === 'Percentage' ? `${v}%` : v}
                    </Button>
                  ))}
                </div>
              </div>
            )}
            {kind === 'Scheme' && (
              <div className="space-y-1">
                <Label htmlFor="disc-scheme">{t('Discount scheme')}</Label>
                <Select id="disc-scheme" value={schemeId} onChange={(e) => setSchemeId(e.target.value)}>
                  <option value="">{t('Choose…')}</option>
                  {schemes.data
                    ?.filter((s) => !s.code)
                    .map((s) => (
                      <option key={s.discountId} value={s.discountId}>
                        {s.name} ({s.discountType === 'Percentage' ? `${s.value}%` : `Rs. ${s.value}`})
                        {s.requiresApproval ? ` · ${t('needs approval')}` : ''}
                      </option>
                    ))}
                </Select>
                {scheme && scheme.minBillAmount > 0 && (
                  <p className="text-muted text-xs">
                    {t('Minimum bill')} <Money value={scheme.minBillAmount} />
                  </p>
                )}
              </div>
            )}
            {kind === 'Coupon' && (
              <div className="space-y-1">
                <Label htmlFor="disc-coupon">{t('Coupon code')}</Label>
                <Input
                  id="disc-coupon"
                  value={coupon}
                  maxLength={BILL_LIMITS.couponCode}
                  onChange={(e) => setCoupon(e.target.value.toUpperCase())}
                  autoComplete="off"
                  aria-invalid={!!check.errors.coupon}
                />
                {check.errors.coupon && <p className="text-danger text-xs">{t(check.errors.coupon)}</p>}
              </div>
            )}
            {kind !== 'Coupon' && (
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">{t('Apply to')}</legend>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant={scope === 'Bill' ? 'primary' : 'secondary'}
                    onClick={() => setScope('Bill')}
                  >
                    {t('Whole bill')}
                  </Button>
                  <Button
                    size="sm"
                    variant={scope === 'Items' ? 'primary' : 'secondary'}
                    onClick={() => setScope('Items')}
                  >
                    {t('Chosen items')}
                  </Button>
                </div>
                {scope === 'Items' && check.errors.items && (
                  <p className="text-danger text-xs">{t(check.errors.items)}</p>
                )}
                {scope === 'Items' && (
                  <ul className="max-h-48 space-y-1 overflow-y-auto">
                    {bill.items.map((i) => (
                      <li key={i.billItemId}>
                        <label className="flex min-h-10 items-center gap-2 text-sm">
                          <Checkbox
                            checked={items.includes(i.billItemId)}
                            onCheckedChange={(v) =>
                              setItems((s) => (v ? [...s, i.billItemId] : s.filter((x) => x !== i.billItemId)))
                            }
                          />
                          <span className="flex-1">{i.name}</span>
                          <Money value={i.amount} />
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </fieldset>
            )}
            {maxPoints > 0 && scope === 'Bill' && (
              <div className="space-y-1">
                <Label htmlFor="disc-points">{t('Redeem loyalty points (has {{n}})', { n: maxPoints })}</Label>
                <Input
                  id="disc-points"
                  inputMode="numeric"
                  value={points}
                  onChange={(e) => setPoints(e.target.value.replace(/\D/g, ''))}
                />
                <p className="text-muted text-xs">{t('1 point = Rs {{v}}', { v: pointValue })}</p>
              </div>
            )}
          </div>
          <aside className="bg-canvas rounded-card p-3 text-sm" aria-label={t('Preview')}>
            <h3 className="mb-2 font-semibold">{t('Preview')}</h3>
            {kind === 'Coupon' ? (
              <p className="text-muted">{t('The coupon is checked when you apply it.')}</p>
            ) : (
              <dl className="space-y-1">
                <div className="flex justify-between">
                  <dt>{t('Discount')}</dt>
                  <dd>
                    <Money value={preview.discount.neg()} />
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt>{t('Service charge')}</dt>
                  <dd>
                    <Money value={preview.serviceCharge} />
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt>{t('VAT')}</dt>
                  <dd>
                    <Money value={preview.vat} />
                  </dd>
                </div>
                <div className="border-border flex justify-between border-t pt-1 font-semibold">
                  <dt>{t('New total')}</dt>
                  <dd>
                    <Money value={preview.grandTotal} />
                  </dd>
                </div>
              </dl>
            )}
          </aside>
        </div>
        <DialogFooter>
          {bill.discountAmount > 0 && (
            <Button
              variant="danger-outline"
              className="tablet:mr-auto"
              disabled={apply.isPending}
              loading={removing}
              onClick={() => void remove()}
            >
              {t('Remove discount')}
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button
            disabled={!valid || apply.isPending}
            loading={apply.isPending && !removing}
            onClick={() => void submit()}
          >
            {t('Apply discount')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
