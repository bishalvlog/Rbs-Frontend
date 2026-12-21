import { Banknote, CreditCard, HandCoins, QrCode, Smartphone, Wallet } from 'lucide-react';
import { type KeyboardEvent, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { BillDto, PaymentMethod } from '@/api/types';
import { Money } from '@/shared/components/Money';
import { NumericKeypad } from '@/shared/components/NumericKeypad';
import { showProblem } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/shared/components/ui/dialog';
import { Input, Label } from '@/shared/components/ui/input';
import { NEEDS_REFERENCE, PAYMENT_LABELS } from '@/shared/constants/enums';
import { useHotkeys } from '@/shared/hooks';
import { usePaymentMethods } from '@/shared/hooks/usePaymentMethods';
import { changeDue } from '@/shared/lib/billCalc';
import { cn } from '@/shared/lib/cn';
import { apiAssetUrl } from '@/shared/lib/outletImages';
import { dec } from '@/shared/lib/decimal';
import { useOfflineStore } from '@/stores/offlineStore';
import { useAddPayment } from '../hooks';
import { MONEY_PATTERN, PAYMENT_LIMITS, tenderSchema } from '../schemas';

const ICONS: Record<PaymentMethod, typeof Banknote> = {
  Cash: Banknote,
  Card: CreditCard,
  ESewa: Wallet,
  Khalti: Smartphone,
  FonepayQr: QrCode,
  Credit: HandCoins,
  Advance: HandCoins,
};

/** Notes a customer is likely to hand over: the exact amount, then the next 100, 500 and 1000. */
const quickCash = (amount: number) => {
  const opts = new Set<number>();
  for (const step of [100, 500, 1000]) opts.add(Math.ceil(amount / step) * step);
  return [...opts].filter((v) => v > amount).sort((a, b) => a - b);
};

/**
 * Tender panel (FR-PAY-01 to 03). The usual case is one tap: pick Cash or QR, enter what was received, pay.
 * "Split payment" opens the amount field for a part payment; the bill stays open until the balance is zero.
 */
export function TenderPanel({ bill, onSettled }: { bill: BillDto; onSettled: (bill: BillDto) => void }) {
  const { t } = useTranslation();
  const online = useOfflineStore((s) => s.online);
  const add = useAddPayment(bill.billId);
  const outlet = usePaymentMethods();
  const methods: PaymentMethod[] = bill.depositAvailable > 0 ? ['Advance', ...outlet.methods] : outlet.methods;
  const [picked, setMethod] = useState<PaymentMethod>(bill.depositAvailable > 0 ? 'Advance' : 'Cash');
  // the outlet may have switched Cash off: fall back to the first method it takes
  const method = methods.includes(picked) ? picked : methods[0]!;
  const qrSrc = apiAssetUrl(outlet.qrUrl);
  const [qrOpen, setQrOpen] = useState(false);
  const defaultAmount = method === 'Advance' ? Math.min(bill.balance, bill.depositAvailable) : bill.balance;
  const [split, setSplit] = useState(false);
  const [amount, setAmount] = useState(String(defaultAmount));
  const [tendered, setTendered] = useState('');
  const [reference, setReference] = useState('');
  const [focus, setFocus] = useState<'amount' | 'tendered'>('tendered');

  // Reset the inputs when the method or the balance changes (state adjusted during render, not in an effect).
  const resetKey = `${method}|${bill.balance}|${bill.depositAvailable}`;
  const [seenKey, setSeenKey] = useState(resetKey);
  if (resetKey !== seenKey) {
    const balanceChanged = seenKey.split('|').slice(1).join('|') !== resetKey.split('|').slice(1).join('|');
    setSeenKey(resetKey);
    // a split amount the cashier typed survives a change of method (e.g. typed 500, then picked QR)
    if (!split || balanceChanged || method === 'Advance') setAmount(String(defaultAmount));
    setTendered('');
    setReference('');
    setFocus('tendered');
  }

  const schema = useMemo(
    () => tenderSchema(bill.balance, method, bill.depositAvailable),
    [bill.balance, bill.depositAvailable, method],
  );
  const parsed = schema.safeParse({ amount, tendered, reference });
  const errors = parsed.success ? {} : Object.fromEntries(parsed.error.issues.map((i) => [i.path[0], i.message]));
  const change = method === 'Cash' && MONEY_PATTERN.test(tendered) && amount ? changeDue(tendered, amount) : null;
  const settles = dec(amount || '0').eq(bill.balance);
  const needsCustomer = method === 'Credit' && !bill.customerId;
  const needsReference = NEEDS_REFERENCE.includes(method);
  // never two payments from one press: F8 can repeat before the pending state renders (QA-7)
  const paying = useRef(false);
  const canPay = parsed.success && online && !needsCustomer && bill.balance > 0 && !add.isPending;

  /** Records the payment; true when it went through. */
  const pay = async () => {
    if (!canPay || paying.current) return false;
    paying.current = true;
    try {
      const res = await add.mutateAsync({
        method,
        amount: Number(amount),
        tenderedAmount: method === 'Cash' ? Number(tendered) : null,
        referenceNo: needsReference ? reference.trim() : null,
      });
      if (res.balance <= 0) onSettled(res);
      else setSplit(true); // keep the amount field open for the next part
      return true;
    } catch (e) {
      showProblem(e);
      return false;
    } finally {
      paying.current = false;
    }
  };

  useHotkeys({ F8: () => void pay() });

  const toggleSplit = () => {
    if (split) setAmount(String(defaultAmount));
    setFocus(split ? 'tendered' : 'amount');
    setSplit(!split);
  };

  const onEnter = (e: KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void pay();
    }
  };

  if (bill.balance <= 0) return null;

  const showKeypad = method === 'Cash' || (split && focus === 'amount');

  return (
    <div className="space-y-4">
      <div
        className={cn('grid gap-2', methods.length > 2 ? 'grid-cols-3' : 'grid-cols-2')}
        role="radiogroup"
        aria-label={t('Payment method')}
      >
        {methods.map((m) => {
          const Icon = ICONS[m];
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={method === m}
              onClick={() => {
                setMethod(m);
                // QR: show the code to the customer straight away
                if (m === 'FonepayQr') setQrOpen(true);
              }}
              className={cn(
                'rounded-input flex min-h-16 items-center justify-center gap-2 border-2 text-base font-semibold transition-colors',
                method === m
                  ? 'border-primary bg-primary text-white'
                  : 'border-border hover:border-primary hover:bg-primary-tint bg-white',
              )}
            >
              <Icon className="size-6" aria-hidden />
              {t(PAYMENT_LABELS[m])}
            </button>
          );
        })}
      </div>

      {method === 'Advance' && (
        <p className="text-muted text-sm">
          {t('Deposit left')}: <Money value={bill.depositAvailable} />
        </p>
      )}
      {needsCustomer && (
        <p className="text-danger text-sm" role="alert">
          {t('Attach a customer to the bill to pay on credit.')}
        </p>
      )}

      {/* What this payment covers: the whole balance unless the cashier splits it. */}
      <div className="flex items-center justify-between gap-2">
        {split ? (
          <div className="flex-1 space-y-1">
            <Label htmlFor="pay-amount">{t('Amount')}</Label>
            <Input
              id="pay-amount"
              inputMode="decimal"
              value={amount}
              onFocus={() => setFocus('amount')}
              onChange={(e) => setAmount(e.target.value)}
              onKeyDown={onEnter}
              className="text-right text-lg tabular-nums"
              aria-invalid={!!errors.amount}
              aria-describedby="pay-amount-err"
            />
            {errors.amount && (
              <p id="pay-amount-err" className="text-danger text-xs">
                {t(errors.amount)}
              </p>
            )}
          </div>
        ) : (
          <div>
            <p className="text-muted text-xs">{t('To pay')}</p>
            <Money value={Number(amount) || 0} className="text-2xl font-bold" />
          </div>
        )}
        <Button size="sm" variant="ghost" onClick={toggleSplit} className="self-start">
          {split ? t('Pay full amount') : t('Split payment')}
        </Button>
      </div>

      {method === 'Cash' && (
        <>
          <div className="space-y-1">
            <Label htmlFor="pay-tendered">{t('Cash received')}</Label>
            <Input
              id="pay-tendered"
              inputMode="decimal"
              value={tendered}
              autoFocus
              placeholder={String(Number(amount) || '')}
              onFocus={() => setFocus('tendered')}
              onChange={(e) => setTendered(e.target.value)}
              onKeyDown={onEnter}
              className="h-12 text-right text-xl tabular-nums"
              aria-invalid={!!tendered && !!errors.tendered}
              aria-describedby="pay-tendered-err"
            />
            {tendered && errors.tendered && (
              <p id="pay-tendered-err" className="text-danger text-xs">
                {t(errors.tendered)}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setTendered(amount)}>
              {t('Exact')}
            </Button>
            {quickCash(Number(amount) || 0).map((v) => (
              <Button key={v} size="sm" variant="secondary" onClick={() => setTendered(String(v))}>
                <Money value={v} />
              </Button>
            ))}
          </div>
          <div className="bg-primary-tint rounded-input flex items-center justify-between px-4 py-3">
            <span className="text-primary font-medium">{t('Change due')}</span>
            <Money value={change ?? 0} className="text-primary text-2xl font-bold" />
          </div>
        </>
      )}

      {method === 'FonepayQr' && (
        <div className="rounded-input border-border flex items-center gap-3 border p-3">
          {qrSrc ? (
            <img src={qrSrc} alt="" className="size-16 shrink-0 bg-white object-contain" />
          ) : (
            <QrCode className="text-muted size-10 shrink-0" aria-hidden />
          )}
          <p className="text-muted flex-1 text-sm">
            {t('Show the QR to the customer, then confirm once the payment arrives.')}
          </p>
          <Button size="sm" variant="secondary" onClick={() => setQrOpen(true)}>
            <QrCode />
            {t('Show QR')}
          </Button>
        </div>
      )}

      <Dialog open={qrOpen && method === 'FonepayQr'} onOpenChange={setQrOpen}>
        <DialogContent title={t('Scan to pay')} size="sm">
          {qrSrc ? (
            <img
              src={qrSrc}
              alt={t('Payment QR code')}
              className="border-border mx-auto aspect-square w-full max-w-72 rounded-md border bg-white object-contain p-2"
            />
          ) : (
            <p className="text-muted rounded-input bg-canvas px-3 py-2 text-sm">
              {t('No QR picture yet. An admin can upload it in Settings > General > Payment methods.')}
            </p>
          )}
          {/* The bill's own totals: any discount is already taken off by the server. */}
          <dl className="mt-4 space-y-1 text-sm" aria-label={t('Amount to pay')}>
            {bill.discountAmount > 0 && (
              <div className="flex justify-between">
                <dt className="text-muted">{t('Discount')}</dt>
                <dd className="text-danger">
                  <Money value={-bill.discountAmount} />
                </dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted">{t('Bill total')}</dt>
              <dd>
                <Money value={bill.grandTotal} />
              </dd>
            </div>
            {bill.paidAmount > 0 && (
              <div className="flex justify-between">
                <dt className="text-muted">{t('Already paid')}</dt>
                <dd>
                  <Money value={-bill.paidAmount} />
                </dd>
              </div>
            )}
            <div className="border-divider flex items-center justify-between border-t pt-2">
              <dt className="font-semibold">{t('To pay now')}</dt>
              <dd>
                <Money value={Number(amount) || 0} className="text-primary text-3xl font-bold" />
              </dd>
            </div>
          </dl>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setQrOpen(false)}>
              {t('Cancel')}
            </Button>
            <Button
              disabled={!canPay}
              loading={add.isPending}
              onClick={() => void pay().then((ok) => ok && setQrOpen(false))}
            >
              {t('Payment received')} · {settles ? t('Pay and print') : t('Add payment')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {needsReference && (
        <div className="space-y-1">
          <Label htmlFor="pay-ref">{t('Reference no.')}</Label>
          <Input
            id="pay-ref"
            value={reference}
            autoFocus
            maxLength={PAYMENT_LIMITS.reference}
            onChange={(e) => setReference(e.target.value)}
            onKeyDown={onEnter}
            autoComplete="off"
            className="h-12 text-lg"
            aria-invalid={!!reference && !!errors.reference}
          />
          {reference && errors.reference && <p className="text-danger text-xs">{t(errors.reference)}</p>}
          <p className="text-muted text-xs">{t('Approval or transaction ID only, never card numbers.')}</p>
        </div>
      )}

      {showKeypad && (
        <NumericKeypad
          value={focus === 'amount' && split ? amount : tendered}
          onChange={focus === 'amount' && split ? setAmount : setTendered}
          allowDecimal
          label={focus === 'amount' && split ? t('Amount') : t('Cash received')}
        />
      )}

      {!online && <p className="text-danger text-sm">{t('Payments need the connection to the server.')}</p>}

      <Button
        size="lg"
        className="h-14 w-full text-base"
        disabled={!canPay}
        loading={add.isPending}
        onClick={() => void pay()}
        title="F8"
      >
        {settles ? t('Pay and print') : t('Add payment')} Â· <Money value={Number(amount) || 0} /> Â· F8
      </Button>
    </div>
  );
}
