import { Ban, Printer, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import type { BillDto, BillSummaryDto } from '@/api/types';
import { RefundDialog } from '@/features/payments';
import { usePerm } from '@/shared/components/Can';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { DataTable } from '@/shared/components/DataTable';
import { DateRangePicker, presetRange } from '@/shared/components/DateRangePicker';
import { DualDate } from '@/shared/components/DualDate';
import { Money } from '@/shared/components/Money';
import { PageHeader } from '@/shared/components/PageHeader';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { SearchBox } from '@/shared/components/SearchBox';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Button } from '@/shared/components/ui/button';
import { Select } from '@/shared/components/ui/input';
import { BILL_STATUSES } from '@/shared/constants/enums';
import { Perm } from '@/shared/constants/permissions';
import { localIsoDate, todayIso, validIsoDate } from '@/shared/lib/dates';
import { billingApi } from '../api';
import { useBills, usePrintBill, useVoidBill } from '../hooks';

/** Bill history with Reprint (COPY), Void (same day) and Refund, all with a manager PIN where needed (FR-BIL-06, 07, FR-PAY-04). */
export function Component() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const canOpen = usePerm(Perm.BillCreate);
  const def = presetRange('today');
  const filter = {
    from: validIsoDate(params.get('from')) ?? def.from,
    to: validIsoDate(params.get('to')) ?? def.to,
    status: params.get('status') ?? '',
    search: params.get('q') ?? '',
    page: Number(params.get('page') ?? 1),
    pageSize: 25,
  };
  const update = (patch: Record<string, string>) =>
    setParams({ ...Object.fromEntries(params), page: '1', ...patch }, { replace: true });
  const bills = useBills({ ...filter, status: filter.status || undefined, search: filter.search || undefined });
  const print = usePrintBill();
  const [voiding, setVoiding] = useState<BillSummaryDto | null>(null);
  const [refunding, setRefunding] = useState<BillDto | null>(null);
  const voidBill = useVoidBill(voiding?.billId ?? 0);
  const today = todayIso();

  const openRefund = async (id: number) => {
    try {
      setRefunding(await billingApi.get(id));
    } catch (e) {
      showProblem(e);
    }
  };

  return (
    <div>
      <PageHeader title={t('Bill history')} />
      <DataTable<BillSummaryDto>
        data={bills.data?.items}
        loading={bills.isLoading}
        error={bills.error}
        onRetry={() => void bills.refetch()}
        csvName="bills"
        getRowId={(b) => String(b.billId)}
        onRowClick={canOpen ? (b) => navigate(`/billing/${b.billId}`) : undefined}
        paging={{
          page: filter.page,
          pageSize: filter.pageSize,
          total: bills.data?.total ?? 0,
          onPageChange: (p) => update({ page: String(p) }),
        }}
        toolbar={
          <>
            <DateRangePicker
              value={{ from: filter.from, to: filter.to }}
              onChange={(r) => update({ from: r.from, to: r.to })}
            />
            <Select
              aria-label={t('Status')}
              value={filter.status}
              onChange={(e) => update({ status: e.target.value })}
              className="w-44"
            >
              <option value="">{t('All statuses')}</option>
              {BILL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t(s)}
                </option>
              ))}
            </Select>
            <SearchBox
              value={filter.search}
              onChange={(q) => update({ q })}
              placeholder={t('Invoice, order or customer')}
              className="w-64"
            />
          </>
        }
        columns={[
          { header: t('Invoice'), accessorKey: 'invoiceNo' },
          {
            header: t('Date'),
            accessorKey: 'billDate',
            cell: (c) => <DualDate value={c.row.original.billDate} withTime />,
          },
          { header: t('Order'), accessorKey: 'orderNo' },
          { header: t('Table'), accessorKey: 'tableNo' },
          { header: t('Customer'), accessorKey: 'customerName' },
          { header: t('Cashier'), accessorKey: 'cashierName' },
          { header: t('Total'), accessorKey: 'grandTotal', cell: (c) => <Money value={c.row.original.grandTotal} /> },
          {
            header: t('Refunded'),
            accessorKey: 'refundedAmount',
            cell: (c) =>
              c.row.original.refundedAmount ? (
                <Money value={c.row.original.refundedAmount} className="text-danger" />
              ) : (
                ''
              ),
          },
          { header: t('Prints'), accessorKey: 'printCount' },
          { header: t('Status'), accessorKey: 'status', cell: (c) => <StatusBadge status={c.row.original.status} /> },
          {
            id: 'actions',
            header: '',
            enableHiding: false,
            cell: ({ row: { original: b } }) => (
              <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => print.mutate(b.billId, { onError: (e) => showProblem(e) })}
                  aria-label={t('Reprint {{no}}', { no: b.invoiceNo })}
                >
                  <Printer />
                </Button>
                {b.status !== 'Void' && b.refundedAmount === 0 && localIsoDate(b.billDate) >= today && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-danger"
                    onClick={() => setVoiding(b)}
                    aria-label={t('Void {{no}}', { no: b.invoiceNo })}
                  >
                    <Ban />
                  </Button>
                )}
                {b.status === 'Paid' && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-danger"
                    onClick={() => void openRefund(b.billId)}
                    aria-label={t('Refund {{no}}', { no: b.invoiceNo })}
                  >
                    <RotateCcw />
                  </Button>
                )}
              </div>
            ),
          },
        ]}
      />
      <ConfirmDialog
        open={!!voiding}
        onOpenChange={(o) => !o && setVoiding(null)}
        title={t('Void invoice {{no}}?', { no: voiding?.invoiceNo })}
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
            void bills.refetch();
          } catch (e) {
            showProblem(e);
            throw e;
          }
        }}
      />
      {refunding && (
        <RefundDialog
          bill={refunding}
          onClose={() => {
            setRefunding(null);
            void bills.refetch();
          }}
        />
      )}
    </div>
  );
}
