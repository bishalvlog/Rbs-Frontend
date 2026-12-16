import { Banknote, CreditCard, HandCoins, QrCode, Smartphone, Wallet } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { BillDto, PaymentMethod } from '@/api/types';
import { Money } from '@/shared/components/Money';
import { NumericKeypad } from '@/shared/components/NumericKeypad';
import { showProblem } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Input, Label } from '@/shared/components/ui/input';
import { NEEDS_REFERENCE, PAYMENT_METHODS } from '@/shared/constants/enums';
import { useHotkeys } from '@/shared/hooks';
import { changeDue } from '@/shared/lib/billCalc';
import { cn } from '@/shared/lib/cn';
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
const LABELS: Record<PaymentMethod, string> = {
  Cash: 'Cash',
  Card: 'Card',
  ESewa: 'eSewa',
  Khalti: 'Khalti',
  FonepayQr: 'Fonepay QR',
  Credit: 'Credit',
  Advance: 'Deposit',
};

const quickCash = (amount: number) => {
  const opts = new Set<number>([amount]);
  for (const step of [100, 500, 1000]) opts.add(Math.ceil(amount / step) * step);
  return [...opts]
    .filter((v) => v >= amount)
    .sort((a, b) => a - b)
    .slice(0, 4);
};

/**
 * Tender panel (FR-PAY-01 to 03): one or more payments until the balance is zero; cash shows tendered and change due.
 * "Pay and print" settles the remaining balance; "Add payment" records a part payment (split tender).
 */
export function TenderPanel({ bill, onSettled }: { bill: BillDto; onSettled: (bill: BillDto) => void }) {
  const { t } = useTranslation();
  const online = useOfflineStore((s) => s.online);
  const add = useAddPayment(bill.billId);
  const methods: PaymentMethod[] = bill.depositAvailable > 0 ? ['Advance', ...PAYMENT_METHODS] : PAYMENT_METHODS;
  const [method, setMethod] = useState<PaymentMethod>(bill.depositAvailable > 0 ? 'Advance' : 'Cash');
  const defaultAmount = method === 'Advance' ? Math.min(bill.balance, bill.depositAvailable) : bill.balance;
  const [amount, setAmount] = useState(String(defaultAmount));
  const [tendered, setTendered] = useState('');
  const [reference, setReference] = useState('');
  const [focus, setFocus] = useState<'amount' | 'tendered'>('tendered');

  // Reset the inputs when the method or the balance changes (state adjusted during render, not in an effect).
  const resetKey = `${method}|${bill.balance}|${bill.depositAvailable}`;
  const [seenKey, setSeenKey] = useState(resetKey);
  if (resetKey !== seenKey) {
    setSeenKey(resetKey);
    setAmount(String(defaultAmount));
    setTendered('');
    setReference('');
    setFocus(method === 'Cash' ? 'tendered' : 'amount');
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
  // never two payments from one press: F8 can repeat before the pending state renders (QA-7)
  const paying = useRef(false);
  const canPay = parsed.success && online && !needsCustomer && bill.balance > 0 && !add.isPending;

  const pay = async () => {
    if (!canPay || paying.current) return;
    paying.current = true;
    try {
      const res = await add.mutateAsync({
        method,
        amount: Number(amount),
        tenderedAmount: method === 'Cash' ? Number(tendered) : null,
        referenceNo: NEEDS_REFERENCE.includes(method) ? reference.trim() : null,
      });
      if (res.balance <= 0) onSettled(res);
    } catch (e) {
      showProblem(e);
    } finally {
      paying.current = false;
    }
  };

  useHotkeys({ F8: () => void pay() });

  if (bill.balance <= 0) return null;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t('Payment method')}>
        {methods.map((m) => {
          const Icon = ICONS[m];
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={method === m}
              onClick={() => setMethod(m)}
              className={cn(
                'flex min-h-14 flex-col items-center justify-center gap-1 rounded-[6px] border text-sm font-medium',
                method === m ? 'border-primary bg-primary text-white' : 'border-border hover:bg-primary-tint bg-white',
              )}
            >
              <Icon className="size-5" aria-hidden />
              {t(LABELS[m])}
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
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label htmlFor="pay-amount">{t('Amount')}</Label>
          <Input
            id="pay-amount"
            inputMode="decimal"
            value={amount}
            onFocus={() => setFocus('amount')}
            onChange={(e) => setAmount(e.target.value)}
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
        {method === 'Cash' ? (
          <div className="space-y-1">
            <Label htmlFor="pay-tendered">{t('Cash received')}</Label>
            <Input
              id="pay-tendered"
              inputMode="decimal"
              value={tendered}
              onFocus={() => setFocus('tendered')}
              onChange={(e) => setTendered(e.target.value)}
              className="text-right text-lg tabular-nums"
              aria-invalid={!!tendered && !!errors.tendered}
              aria-describedby="pay-tendered-err"
            />
            {tendered && errors.tendered && (
              <p id="pay-tendered-err" className="text-danger text-xs">
                {t(errors.tendered)}
              </p>
            )}
          </div>
        ) : NEEDS_REFERENCE.includes(method) ? (
          <div className="space-y-1">
            <Label htmlFor="pay-ref">{t('Reference no.')}</Label>
            <Input
              id="pay-ref"
              value={reference}
              maxLength={PAYMENT_LIMITS.reference}
              onChange={(e) => setReference(e.target.value)}
              autoComplete="off"
              aria-invalid={!!reference && !!errors.reference}
            />
            {reference && errors.reference && <p className="text-danger text-xs">{t(errors.reference)}</p>}
            <p className="text-muted text-xs">{t('Approval or transaction ID only, never card numbers.')}</p>
          </div>
        ) : null}
      </div>
      {method === 'Cash' && (
        <>
          <div className="flex flex-wrap gap-2">
            {quickCash(Number(amount) || 0).map((v) => (
              <Button key={v} size="sm" variant="secondary" onClick={() => setTendered(String(v))}>
                <Money value={v} />
              </Button>
            ))}
          </div>
          <div className="bg-primary-tint flex items-center justify-between rounded-[6px] px-4 py-3">
            <span className="text-primary font-medium">{t('Change due')}</span>
            <Money value={change ?? 0} className="text-primary text-2xl font-bold" />
          </div>
        </>
      )}
      {(method === 'Cash' || focus === 'amount') && (
        <NumericKeypad
          value={focus === 'tendered' ? tendered : amount}
          onChange={focus === 'tendered' ? setTendered : setAmount}
          allowDecimal
          label={focus === 'tendered' ? t('Cash received') : t('Amount')}
        />
      )}
      {!online && <p className="text-danger text-sm">{t('Payments need the connection to the server.')}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="secondary"
          size="lg"
          disabled={!canPay || settles}
          loading={add.isPending && !settles}
          onClick={() => void pay()}
        >
          {t('Add payment')}
        </Button>
        <Button
          size="lg"
          disabled={!canPay || !settles}
          loading={add.isPending && settles}
          onClick={() => void pay()}
          title="F8"
        >
          {t('Pay and print')} · F8
        </Button>
      </div>
    </div>
  );
}
