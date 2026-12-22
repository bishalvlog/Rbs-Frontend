import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SupplierDto } from '@/api/types';
import { DataTable } from '@/shared/components/DataTable';
import { PageHeader } from '@/shared/components/PageHeader';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/misc';
import { PurchasingTabs } from '../components/PurchasingTabs';
import { SupplierDialog } from '../components/SupplierDialog';
import { useSuppliers } from '../hooks';

/** Suppliers (FR-PUR-01). */
export function Component() {
  const { t } = useTranslation();
  const list = useSuppliers();
  const [editing, setEditing] = useState<{ supplier?: SupplierDto } | null>(null);
  return (
    <div>
      <PageHeader
        title={t('Purchasing')}
        actions={
          <Button onClick={() => setEditing({})}>
            <Plus />
            {t('New supplier')}
          </Button>
        }
      />
      <PurchasingTabs />
      <DataTable<SupplierDto>
        data={list.data}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => void list.refetch()}
        csvName="suppliers"
        emptyTitle={t('No suppliers yet')}
        onRowClick={(s) => setEditing({ supplier: s })}
        columns={[
          {
            header: t('Name'),
            accessorKey: 'name',
            cell: (c) => <span className="font-medium">{c.row.original.name}</span>,
          },
          { header: t('Contact person'), accessorKey: 'contactPerson' },
          { header: t('Phone'), accessorKey: 'phone' },
          { header: t('Email'), accessorKey: 'email' },
          { header: t('PAN/VAT'), accessorKey: 'panVatNo' },
          {
            header: t('Status'),
            accessorKey: 'isActive',
            cell: (c) => (
              <span className="flex gap-1">
                <Badge tone={c.row.original.isActive ? 'success' : 'neutral'}>
                  {c.row.original.isActive ? t('Active') : t('Inactive')}
                </Badge>
                {c.row.original.allOutlets && <Badge tone="info">{t('All outlets')}</Badge>}
              </span>
            ),
          },
        ]}
      />
      {editing && <SupplierDialog supplier={editing.supplier} onClose={() => setEditing(null)} />}
    </div>
  );
}
