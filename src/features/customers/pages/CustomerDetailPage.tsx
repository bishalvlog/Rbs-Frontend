import { ArrowLeft, Pencil } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import type { PaymentMethod } from '@/api/types';
import { Can } from '@/shared/components/Can';
import { DualDate } from '@/shared/components/DualDate';
import { Money } from '@/shared/components/Money';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/shared/components/ui/dialog';
import { Input, Label, Select } from '@/shared/components/ui/input';
import { Card, CardHeader } from '@/shared/components/ui/misc';
import { NEEDS_REFERENCE, PAYMENT_LABELS } from '@/shared/constants/enums';
import { usePaymentMethods } from '@/shared/hooks/usePaymentMethods';
import { Perm } from '@/shared/constants/permissions';
import { CustomerFormDialog } from '../components/CustomerFormDialog';
import { useCustomerHistory, useSettleCredit } from '../hooks';

/** Customer profile, visits, bills, loyalty ledger and credit settlement. */
export function Component() {
  const { t } = useTranslation();
  const id = Number(useParams().id);
  const h = useCustomerHistory(id);
  const [editing, setEditing] = useState(false);
  const [settling, setSettling] = useState(false);
  if (h.isLoading) return <LoadingState />;
  if (h.error || !h.data) return <ErrorState problem={h.error} onRetry={() => void h.refetch()} />;
  const c = h.data.customer;
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="icon">
          <Link to="/customers" aria-label={t('Back')}>
            <ArrowLeft />
          </Link>
        </Button>
        <h1 className="flex-1 text-xl font-semibold">{c.fullName}</h1>
        <Button variant="secondary" onClick={() => setEditing(true)}>
          <Pencil />
          {t('Edit')}
        </Button>
      </div>
      <div className="pos:grid-cols-4 grid grid-cols-2 gap-4">
        <Card className="p-4">
          <p className="text-muted text-sm">{t('Visits')}</p>
          <p className="text-2xl font-semibold">{h.data.visits}</p>
        </Card>
        <Card className="p-4">
          <p className="text-muted text-sm">{t('Total spent')}</p>
          <p className="text-2xl font-semibold">
            <Money value={h.data.totalSpent} />
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-muted text-sm">{t('Loyalty points')}</p>
          <p className="text-2xl font-semibold">{c.loyaltyPoints}</p>
        </Card>
        <Card className="p-4">
          <p className="text-muted text-sm">{t('Credit due')}</p>
          <p className="text-2xl font-semibold">
            <Money value={c.creditOutstanding} />
          </p>
          {c.creditOutstanding > 0 && (
            <Can perm={Perm.PaymentCreate}>
              <Button size="sm" className="mt-2" onClick={() => setSettling(true)}>
                {t('Settle credit')}
              </Button>
            </Can>
          )}
        </Card>
      </div>
      <div className="pos:grid-cols-2 grid gap-4">
        <Card>
          <CardHeader title={t('Bills')} />
          <ul className="divide-border divide-y text-sm">
            {h.data.bills.length === 0 && <li className="text-muted p-4">{t('No bills yet.')}</li>}
            {h.data.bills.map((b) => (
              <li key={b.billId} className="flex items-center justify-between gap-2 px-4 py-2">
                <span>
                  {t('Invoice {{no}}', { no: b.invoiceNo })}
                  <span className="text-muted block text-xs">
                    <DualDate value={b.billDate} />
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <StatusBadge status={b.status} />
                  <Money value={b.grandTotal} />
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title={t('Loyalty history')} />
          <ul className="divide-border divide-y text-sm">
            {h.data.loyalty.length === 0 && <li className="text-muted p-4">{t('No points yet.')}</li>}
            {h.data.loyalty.map((l) => (
              <li key={l.id} className="flex justify-between px-4 py-2">
                <span>
                  {l.reason}
                  <span className="text-muted block text-xs">
                    <DualDate value={l.createdAt} />
                  </span>
                </span>
                <span className={l.points < 0 ? 'text-danger' : 'text-success'}>
                  {l.points > 0 ? `+${l.points}` : l.points}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <dl className="tablet:grid-cols-3 grid gap-2 text-sm">
        <div>
          <dt className="text-muted">{t('Phone')}</dt>
          <dd>{c.phone}</dd>
        </div>
        <div>
          <dt className="text-muted">{t('Email')}</dt>
          <dd>{c.email ?? 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â'}</dd>
        </div>
        <div>
          <dt className="text-muted">{t('PAN')}</dt>
          <dd>{c.panNo ?? 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â'}</dd>
        </div>
        <div className="tablet:col-span-3">
          <dt className="text-muted">{t('Address')}</dt>
          <dd>{c.address ?? 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â'}</dd>
        </div>
      </dl>
      {editing && <CustomerFormDialog customer={c} onClose={() => setEditing(false)} />}
      {settling && <SettleDialog id={id} due={c.creditOutstanding} onClose={() => setSettling(false)} />}
    </div>
  );
}

function SettleDialog({ id, due, onClose }: { id: number; due: number; onClose: () => void }) {
  const { t } = useTranslation();
  const settle = useSettleCredit(id);
  const [amount, setAmount] = useState(String(due));
  const { methods: paymentMethods } = usePaymentMethods();
  const [picked, setMethod] = useState<PaymentMethod>('Cash');
  // the outlet may have switched Cash off: fall back to the first method it takes
  const method = paymentMethods.includes(picked) ? picked : paymentMethods[0]!;
  const [ref, setRef] = useState('');
  const n = Number(amount);
  // CreditSettlementRequestValidator (CustomerDtos.cs:28-35): amount > 0 with at most 2 decimals, reference <= 50;
  // CustomerService: at most the outstanding credit, a reference for card and wallets
  const valid =
    /^\d+(\.\d{1,2})?$/.test(amount.trim()) &&
    n > 0 &&
    n <= due &&
    (!NEEDS_REFERENCE.includes(method) || ref.trim().length > 0) &&
    ref.trim().length <= 50;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        size="sm"
        title={t('Settle credit')}
        description={
          <>
            {t('Due')}: <Money value={due} />
          </>
        }
      >
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="settle-amount">{t('Amount')}</Label>
            <Input id="settle-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="settle-method">{t('Method')}</Label>
            <Select id="settle-method" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
              {paymentMethods.map((m) => (
                <option key={m} value={m}>
                  {t(PAYMENT_LABELS[m])}
                </option>
              ))}
            </Select>
          </div>
          {NEEDS_REFERENCE.includes(method) && (
            <div className="space-y-1">
              <Label htmlFor="settle-ref">{t('Reference no.')}</Label>
              <Input
                id="settle-ref"
                value={ref}
                maxLength={50}
                autoComplete="off"
                onChange={(e) => setRef(e.target.value)}
              />
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button
            disabled={!valid}
            loading={settle.isPending}
            onClick={() =>
              !settle.isPending &&
              settle.mutate(
                { amount: n, method, referenceNo: ref.trim() || null },
                {
                  onSuccess: () => {
                    notify.success(t('Credit settled'));
                    onClose();
                  },
                  onError: (e) => showProblem(e),
                },
              )
            }
          >
            {t('Settle')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
