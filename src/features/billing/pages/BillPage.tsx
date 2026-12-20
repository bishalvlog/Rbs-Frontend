import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Mail, MessageSquare, Percent, Printer, UserRound } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import { qk } from '@/api/queryKeys';
import type { BillDto } from '@/api/types';
import { RefundDialog, TenderPanel } from '@/features/payments';
import { Can } from '@/shared/components/Can';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { DualDate } from '@/shared/components/DualDate';
import { Money } from '@/shared/components/Money';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Button } from '@/shared/components/ui/button';
import { Card, CardHeader } from '@/shared/components/ui/misc';
import { Perm } from '@/shared/constants/permissions';
import { useHotkeys } from '@/shared/hooks';
import { cn } from '@/shared/lib/cn';
import { localTime } from '@/shared/lib/dates';
import { formatQty } from '@/shared/lib/money';
import { billingApi } from '../api';
import { BillSummary } from '../components/BillSummary';
import { CustomerDialog } from '../components/CustomerDialog';
import { DiscountDialog } from '../components/DiscountDialog';
import { SendDialog } from '../components/SendDialog';
import { useBill, usePrintBill, useVoidBill } from '../hooks';

type Panel = 'discount' | 'customer' | 'void' | 'refund' | 'email' | 'sms' | null;

/** Bill detail: lines, API totals, discount, customer and PAN, tender, print (FR-BIL, FR-PAY). */
export function Component() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const billId = Number(useParams().billId);
  const bill = useBill(billId);
  const order = useQuery({
    queryKey: qk.orders.detail(bill.data?.orderId ?? 0),
    queryFn: () => billingApi.order(bill.data!.orderId),
    enabled: !!bill.data,
  });
  const print = usePrintBill();
  const voidBill = useVoidBill(billId);
  const [panel, setPanel] = useState<Panel>(null);

  const doPrint = () => print.mutate(billId, { onError: (e) => showProblem(e) });
  const onSettled = (paid: BillDto) => {
    notify.success(t('Invoice {{no}} paid', { no: paid.invoiceNo }));
    doPrint();
  };
  useHotkeys({ F9: () => doPrint() });

  if (bill.isLoading) return <LoadingState rows={8} />;
  if (bill.error || !bill.data) return <ErrorState problem={bill.error} onRetry={() => void bill.refetch()} />;
  const b = bill.data;
  const siblings = order.data?.bills ?? [];
  const editable = b.status === 'Unpaid';
  const payments = b.payments.filter((p) => p.kind === 'BillPayment' || p.kind === 'Refund');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button asChild variant="ghost" size="icon">
          <Link to="/billing" aria-label={t('Back to billing')}>
            <ArrowLeft />
          </Link>
        </Button>
        <div className="flex-1">
          <h1 className="font-display text-[28px] leading-tight font-semibold tracking-tight">
            {t('Invoice {{no}}', { no: b.invoiceNo })}{' '}
            <span className="text-muted text-sm font-normal">FY {b.fiscalYear}</span>
          </h1>
          <p className="text-muted text-sm">
            #{b.orderNo}
            {b.tableNo && ` · ${t('Table {{no}}', { no: b.tableNo })}`} · {b.cashierName} · {b.billDateBs} BS ·{' '}
            {localTime(b.billDate)}
          </p>
        </div>
        <StatusBadge status={b.status} />
      </div>
      {siblings.length > 1 && (
        <nav className="flex flex-wrap gap-2" aria-label={t('Split bills')}>
          {siblings.map((s, i) => (
            <Link
              key={s.billId}
              to={`/billing/${s.billId}`}
              aria-current={s.billId === b.billId ? 'page' : undefined}
              className={cn(
                'rounded-input border px-3 py-2 text-sm',
                s.billId === b.billId
                  ? 'border-primary bg-primary-tint text-primary-ink font-semibold'
                  : 'border-border bg-white',
              )}
            >
              {t('Bill {{n}}', { n: i + 1 })} · <Money value={s.grandTotal} /> · {t(s.status)}
            </Link>
          ))}
        </nav>
      )}
      <div className="pos:grid-cols-[minmax(0,1fr)_420px] grid gap-4">
        <div className="space-y-4">
          <Card>
            <CardHeader title={t('Items')} />
            <table className="data-table">
              <thead>
                <tr>
                  <th className="px-4 py-2">{t('Item')}</th>
                  <th className="px-2 py-2 text-right">{t('Qty')}</th>
                  <th className="px-2 py-2 text-right">{t('Rate')}</th>
                  <th className="px-4 py-2 text-right">{t('Amount')}</th>
                </tr>
              </thead>
              <tbody>
                {b.items.map((i) => (
                  <tr key={i.billItemId}>
                    <td className="px-4 py-2">
                      {i.name}
                      {/* the rate already includes the add-ons; they are listed, not added again */}
                      {i.modifiers?.map((m) => (
                        <span key={m.modifierId} className="text-muted block ps-3 text-xs">
                          + {m.name}
                          {m.price !== 0 && (
                            <>
                              {' '}
                              (<Money value={m.price} />)
                            </>
                          )}
                        </span>
                      ))}
                      {!i.isServiceChargeable && <span className="text-muted ml-2 text-xs"> {t('no SC')}</span>}
                      {i.taxId == null && <span className="text-muted ml-2 text-xs">{t('VAT exempt')}</span>}
                      {i.discountAmount > 0 && (
                        <span className="text-danger block text-xs">
                          {t('Discount')} <Money value={-i.discountAmount} />
                          {i.discountName && ` (${i.discountName})`}
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-2 text-right tabular-nums">{formatQty(i.quantity)}</td>
                    <td className="px-2 py-2 text-right">
                      <Money value={i.unitPrice} />
                    </td>
                    <td className="px-4 py-2 text-right">
                      <Money value={i.amount} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Card>
            <CardHeader
              title={t('Customer')}
              actions={
                editable && (
                  <Button size="sm" variant="secondary" onClick={() => setPanel('customer')}>
                    <UserRound />
                    {t('Customer / PAN')}
                  </Button>
                )
              }
            />
            <div className="px-5 pb-5 text-sm">
              {b.customerName ? (
                <p className="font-medium">
                  {b.customerName}{' '}
                  <span className="text-muted">· {t('{{n}} points', { n: b.customerLoyaltyPoints })}</span>
                </p>
              ) : (
                <p className="text-muted">{t('Walk-in customer')}</p>
              )}
              {(b.buyerName || b.buyerPan) && (
                <p className="text-muted">
                  {t('Buyer')}: {b.buyerName} {b.buyerPan && `· PAN ${b.buyerPan}`}
                </p>
              )}
            </div>
          </Card>
          {payments.length > 0 && (
            <Card>
              <CardHeader title={t('Payments')} />
              <ul className="divide-divider divide-y text-sm" aria-label={t('Payments')}>
                {payments.map((p) => (
                  <li key={p.paymentId} className="flex justify-between gap-2 px-4 py-2">
                    <span>
                      {t(p.method === 'Advance' ? 'Deposit' : p.method)}
                      {p.referenceNo && ` · ${p.referenceNo}`}
                      {p.changeAmount ? ` · ${t('change')} ` : ''}
                      {p.changeAmount ? <Money value={p.changeAmount} /> : null}
                      <span className="text-muted block text-xs">
                        {p.receivedBy} · {localTime(p.paidAt)}
                      </span>
                    </span>
                    <Money value={p.amount} className={p.amount < 0 ? 'text-danger' : ''} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {b.creditNotes.length > 0 && (
            <Card>
              <CardHeader title={t('Credit notes')} />
              <ul className="divide-divider divide-y text-sm">
                {b.creditNotes.map((c) => (
                  <li key={c.creditNoteId} className="flex justify-between px-4 py-2">
                    <span>
                      {c.creditNoteNo} · {c.reason}
                      <span className="text-muted block text-xs">
                        <DualDate value={c.creditDate} />
                      </span>
                    </span>
                    <Money value={-c.totalAmount} className="text-danger" />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
        <div className="space-y-4">
          <Card>
            <CardHeader title={t('Summary')} />
            <div className="px-5 pb-5">
              <BillSummary bill={b} />
            </div>
            <div className="border-divider grid grid-cols-2 gap-2 border-t p-5">
              <Can perm={Perm.DiscountApply}>
                <Button
                  variant="secondary"
                  disabled={!editable}
                  onClick={() => setPanel('discount')}
                  title={editable ? undefined : t('Discounts only before any payment')}
                >
                  <Percent />
                  {t('Discount')}
                </Button>
              </Can>
              <Button variant="secondary" loading={print.isPending} onClick={doPrint}>
                <Printer />
                {b.printCount > 0 ? t('Reprint') : t('Print')} · F9
              </Button>
              <Button variant="secondary" onClick={() => setPanel('email')}>
                <Mail />
                {t('Email')}
              </Button>
              <Button variant="secondary" onClick={() => setPanel('sms')}>
                <MessageSquare />
                {t('SMS')}
              </Button>
              {b.canVoid && b.status !== 'Void' && (
                <Button variant="danger-outline" onClick={() => setPanel('void')}>
                  {t('Void bill')}
                </Button>
              )}
              {b.status === 'Paid' && b.refundableAmount > 0 && (
                <Button variant="danger-outline" onClick={() => setPanel('refund')}>
                  {t('Refund')}
                </Button>
              )}
            </div>
          </Card>
          {(b.status === 'Unpaid' || b.status === 'PartiallyPaid') && (
            <Card>
              <CardHeader
                title={t('Take payment')}
                actions={
                  <span className="text-sm">
                    {t('Balance')} <Money value={b.balance} className="font-semibold" />
                  </span>
                }
              />
              <div className="px-5 pb-5">
                <TenderPanel bill={b} onSettled={onSettled} />
              </div>
            </Card>
          )}
          {b.status === 'Paid' && (
            <Button size="lg" className="w-full" onClick={() => navigate('/billing')}>
              {t('Next bill')}
            </Button>
          )}
        </div>
      </div>
      {panel === 'discount' && <DiscountDialog bill={b} onClose={() => setPanel(null)} />}
      {panel === 'customer' && <CustomerDialog bill={b} onClose={() => setPanel(null)} />}
      {panel === 'refund' && <RefundDialog bill={b} onClose={() => setPanel(null)} />}
      {(panel === 'email' || panel === 'sms') && (
        <SendDialog billId={b.billId} channel={panel} onClose={() => setPanel(null)} />
      )}
      <ConfirmDialog
        open={panel === 'void'}
        onOpenChange={(o) => !o && setPanel(null)}
        title={t('Void invoice {{no}}?', { no: b.invoiceNo })}
        description={t(
          'Only same-day bills can be voided. Payments are reversed and the order reopens. A manager PIN may be needed.',
        )}
        confirmLabel={t('Void bill')}
        danger
        requireReason
        onConfirm={async (reason) => {
          try {
            await voidBill.mutateAsync(reason);
            notify.success(t('Bill voided'));
          } catch (e) {
            showProblem(e);
            throw e;
          }
        }}
      />
    </div>
  );
}
