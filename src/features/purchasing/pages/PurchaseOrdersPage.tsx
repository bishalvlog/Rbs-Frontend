import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';
import type { PurchaseOrderDto, PurchaseOrderStatus } from '@/api/types';
import { DataTable } from '@/shared/components/DataTable';
import { DualDate } from '@/shared/components/DualDate';
import { Money } from '@/shared/components/Money';
import { PageHeader } from '@/shared/components/PageHeader';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Button } from '@/shared/components/ui/button';
import { Select } from '@/shared/components/ui/input';
import { PO_STATUSES } from '@/shared/constants/enums';
import { PurchasingTabs } from '../components/PurchasingTabs';
import { usePurchaseOrders } from '../hooks';

const LABEL: Record<string, string> = { PartiallyReceived: 'Partially received' };

/** Purchase orders (FR-PUR-02, 03). */
export function Component() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = (params.get('status') || undefined) as PurchaseOrderStatus | undefined;
  const list = usePurchaseOrders(status);
  return (
    <div>
      <PageHeader
        title={t('Purchasing')}
        actions={
          <Button asChild>
            <Link to="/purchasing/orders/new">
              <Plus />
              {t('New purchase order')}
            </Link>
          </Button>
        }
      />
      <PurchasingTabs />
      <DataTable<PurchaseOrderDto>
        data={list.data}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => void list.refetch()}
        csvName="purchase-orders"
        emptyTitle={t('No purchase orders')}
        onRowClick={(po) => navigate(`/purchasing/orders/${po.purchaseOrderId}`)}
        toolbar={
          <Select
            aria-label={t('Status')}
            value={status ?? ''}
            onChange={(e) => setParams(e.target.value ? { status: e.target.value } : {})}
            className="w-48"
          >
            <option value="">{t('All statuses')}</option>
            {PO_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(LABEL[s] ?? s)}
              </option>
            ))}
          </Select>
        }
        columns={[
          {
            header: t('PO no.'),
            accessorKey: 'poNo',
            cell: (c) => <span className="font-medium">{c.row.original.poNo}</span>,
          },
          { header: t('Supplier'), accessorKey: 'supplierName' },
          {
            header: t('Order date'),
            accessorKey: 'orderDate',
            cell: (c) => <DualDate value={c.row.original.orderDate} />,
          },
          {
            header: t('Expected'),
            accessorKey: 'expectedDate',
            cell: (c) => <DualDate value={c.row.original.expectedDate} />,
          },
          { header: t('Lines'), id: 'lines', accessorFn: (r) => r.items.length },
          { header: t('Total'), accessorKey: 'totalAmount', cell: (c) => <Money value={c.row.original.totalAmount} /> },
          { header: t('Status'), accessorKey: 'status', cell: (c) => <StatusBadge status={c.row.original.status} /> },
        ]}
      />
    </div>
  );
}
