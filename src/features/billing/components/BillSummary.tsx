import { useTranslation } from 'react-i18next';
import type { BillDto } from '@/api/types';
import { Money } from '@/shared/components/Money';
import { cn } from '@/shared/lib/cn';

/** Totals exactly as the API computed them (the client preview is never printed). */
export function BillSummary({ bill }: { bill: BillDto }) {
  const { t } = useTranslation();
  const row = (label: string, value: number, opts: { muted?: boolean; strong?: boolean; negative?: boolean } = {}) => (
    <div
      className={cn('flex justify-between py-1', opts.muted && 'text-muted', opts.strong && 'text-lg font-semibold')}
    >
      <dt>{label}</dt>
      <dd>
        <Money value={opts.negative ? -value : value} />
      </dd>
    </div>
  );
  return (
    <dl className="text-sm">
      {row(t('Subtotal'), bill.subTotal)}
      {bill.discountAmount > 0 &&
        row(
          bill.discountName ? t('Discount ({{name}})', { name: bill.discountName }) : t('Discount'),
          bill.discountAmount,
          { negative: true },
        )}
      {row(t('Service charge {{rate}}%', { rate: bill.serviceChargeRate }), bill.serviceCharge)}
      {row(t('Taxable amount'), bill.taxableAmount, { muted: true })}
      {bill.exemptAmount > 0 && row(t('VAT exempt'), bill.exemptAmount, { muted: true })}
      {row(t('VAT {{rate}}%', { rate: bill.vatRate }), bill.vatAmount)}
      {row(t('Round off'), bill.roundOff, { muted: true })}
      <div className="border-border my-2 border-t" />
      {row(t('Grand total'), bill.grandTotal, { strong: true })}
      {bill.paidAmount > 0 && row(t('Paid'), bill.paidAmount, { muted: true })}
      {bill.paidAmount > 0 && bill.status !== 'Void' && row(t('Balance due'), bill.balance, { strong: true })}
    </dl>
  );
}
