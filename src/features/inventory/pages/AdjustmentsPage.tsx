import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import type { StockTransactionDto, StockTxnType } from '@/api/types';
import { DataTable } from '@/shared/components/DataTable';
import { DateRangePicker } from '@/shared/components/DateRangePicker';
import { DualDate } from '@/shared/components/DualDate';
import { Money } from '@/shared/components/Money';
import { PageHeader } from '@/shared/components/PageHeader';
import { Button } from '@/shared/components/ui/button';
import { Select } from '@/shared/components/ui/input';
import { Card, CardHeader } from '@/shared/components/ui/misc';
import { formatQty } from '@/shared/lib/money';
import { AdjustmentForm } from '../components/AdjustmentForm';
import { useInventory, useStockTransactions } from '../hooks';

const TYPES: StockTxnType[] = ['Purchase', 'Sale', 'Wastage', 'Adjustment', 'Return'];

/** Stock adjustments and wastage (FR-INV-04) with the full movement history (FR-INV-03). */
export function Component() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const items = useInventory('', false);
  const filter = {
    itemId: Number(params.get('item')) || undefined,
    type: (params.get('type') || undefined) as StockTxnType | undefined,
    from: params.get('from') || undefined,
    to: params.get('to') || undefined,
    page: Number(params.get('page') ?? 1),
    pageSize: 25,
  };
  const txns = useStockTransactions(filter);
  const update = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries({ page: '1', ...patch })) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next);
  };

  return (
    <div className="space-y-4">
      <Button variant="link" asChild className="px-0">
        <Link to="/inventory">
          <ArrowLeft />
          {t('Back to inventory')}
        </Link>
      </Button>
      <PageHeader title={t('Stock adjustments')} />
      <Card className="p-4">
        <CardHeader title={t('New entry')} />
        <AdjustmentForm items={items.data ?? []} />
      </Card>
      <DataTable<StockTransactionDto>
        data={txns.data?.items}
        loading={txns.isLoading}
        error={txns.error}
        onRetry={() => void txns.refetch()}
        csvName="stock-movements"
        emptyTitle={t('No stock movements for these filters')}
        paging={{
          page: filter.page,
          pageSize: filter.pageSize,
          total: txns.data?.total ?? 0,
          onPageChange: (p) => update({ page: String(p) }),
        }}
        toolbar={
          <>
            <Select
              aria-label={t('Item')}
              value={filter.itemId ?? ''}
              onChange={(e) => update({ item: e.target.value })}
              className="w-48"
            >
              <option value="">{t('All items')}</option>
              {(items.data ?? []).map((i) => (
                <option key={i.inventoryItemId} value={i.inventoryItemId}>
                  {i.name}
                </option>
              ))}
            </Select>
            <Select
              aria-label={t('Type')}
              value={filter.type ?? ''}
              onChange={(e) => update({ type: e.target.value })}
              className="w-40"
            >
              <option value="">{t('All types')}</option>
              {TYPES.map((x) => (
                <option key={x} value={x}>
                  {t(x)}
                </option>
              ))}
            </Select>
            <DateRangePicker
              value={{ from: filter.from ?? '', to: filter.to ?? '' }}
              onChange={(r) => update({ from: r.from, to: r.to })}
            />
          </>
        }
        columns={[
          {
            header: t('Date'),
            accessorKey: 'txnDate',
            cell: (c) => <DualDate value={c.row.original.txnDate} withTime />,
          },
          { header: t('Item'), accessorKey: 'itemName' },
          { header: t('Type'), accessorKey: 'txnType', cell: (c) => t(c.row.original.txnType) },
          {
            header: t('Quantity'),
            accessorKey: 'quantity',
            cell: (c) => (
              <span className={c.row.original.quantity < 0 ? 'text-danger tabular-nums' : 'tabular-nums'}>
                {c.row.original.quantity > 0 ? '+' : ''}
                {formatQty(c.row.original.quantity)} {c.row.original.unit}
              </span>
            ),
          },
          { header: t('Unit cost'), accessorKey: 'unitCost', cell: (c) => <Money value={c.row.original.unitCost} /> },
          {
            header: t('Reference'),
            id: 'ref',
            accessorFn: (r) => (r.referenceType ? `${r.referenceType} #${r.referenceId ?? ''}` : ''),
          },
          { header: t('Reason'), accessorKey: 'reason' },
          { header: t('By'), accessorKey: 'userName' },
        ]}
      />
    </div>
  );
}
