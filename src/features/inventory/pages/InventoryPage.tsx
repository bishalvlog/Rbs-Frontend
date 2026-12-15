import { Pencil, Plus, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import type { InventoryItemDto } from '@/api/types';
import { Can } from '@/shared/components/Can';
import { DataTable } from '@/shared/components/DataTable';
import { Money } from '@/shared/components/Money';
import { PageHeader } from '@/shared/components/PageHeader';
import { SearchBox } from '@/shared/components/SearchBox';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent } from '@/shared/components/ui/dialog';
import { Badge, Switch } from '@/shared/components/ui/misc';
import { Perm } from '@/shared/constants/permissions';
import { formatQty } from '@/shared/lib/money';
import { AdjustmentForm } from '../components/AdjustmentForm';
import { InventoryItemDialog } from '../components/InventoryItemDialog';
import { useInventory } from '../hooks';

/** Stock list (FR-INV-01, 05): current quantity, reorder level, value at average cost and the low-stock flag. */
export function Component() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const search = params.get('q') ?? '';
  const lowOnly = params.get('low') === '1';
  const list = useInventory(search, lowOnly);
  const [editing, setEditing] = useState<{ item?: InventoryItemDto } | null>(null);
  const [adjusting, setAdjusting] = useState<InventoryItemDto | null>(null);
  const update = (patch: Record<string, string>) => setParams({ q: search, low: lowOnly ? '1' : '0', ...patch });
  const totalValue = (list.data ?? []).reduce((s, i) => s + i.stockValue, 0);

  return (
    <div>
      <PageHeader
        title={t('Inventory')}
        description={list.data ? <>{t('Stock value')}: <Money value={totalValue} /></> : undefined}
        actions={
          <Can perm={Perm.StockAdjust}>
            <Button variant="secondary" asChild><Link to="/inventory/adjustments"><SlidersHorizontal />{t('Adjustments and history')}</Link></Button>
            <Button onClick={() => setEditing({})}><Plus />{t('New stock item')}</Button>
          </Can>
        }
      />
      <DataTable<InventoryItemDto>
        data={list.data}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => void list.refetch()}
        csvName="stock"
        emptyTitle={lowOnly ? t('Nothing is below its reorder level') : t('No stock items yet')}
        toolbar={
          <>
            <SearchBox value={search} onChange={(q) => update({ q })} placeholder={t('Search stock items')} className="w-64" />
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={lowOnly} onCheckedChange={(v) => update({ low: v ? '1' : '0' })} />
              {t('Low stock only')}
            </label>
          </>
        }
        columns={[
          { header: t('Item'), accessorKey: 'name', cell: (c) => <span className="font-medium">{c.row.original.name}</span> },
          { header: t('Unit'), accessorKey: 'unit' },
          {
            header: t('In stock'),
            accessorKey: 'currentStock',
            cell: (c) => (
              <span className="flex items-center gap-2 tabular-nums">
                {formatQty(c.row.original.currentStock)}
                {c.row.original.isLow && <Badge tone="danger">{t('Low')}</Badge>}
              </span>
            ),
          },
          { header: t('Reorder level'), accessorKey: 'reorderLevel', cell: (c) => formatQty(c.row.original.reorderLevel) },
          { header: t('Avg cost'), accessorKey: 'averageCost', cell: (c) => <Money value={c.row.original.averageCost} /> },
          { header: t('Value'), accessorKey: 'stockValue', cell: (c) => <Money value={c.row.original.stockValue} /> },
          {
            id: 'actions',
            header: '',
            enableSorting: false,
            cell: (c) => (
              <Can perm={Perm.StockAdjust}>
                <div className="flex justify-end gap-1">
                  <Button size="sm" variant="secondary" onClick={() => setAdjusting(c.row.original)}>{t('Adjust')}</Button>
                  <Button size="icon" variant="ghost" aria-label={t('Edit {{name}}', { name: c.row.original.name })} onClick={() => setEditing({ item: c.row.original })}><Pencil /></Button>
                </div>
              </Can>
            ),
          },
        ]}
      />
      {editing && <InventoryItemDialog item={editing.item} onClose={() => setEditing(null)} />}
      {adjusting && (
        <Dialog open onOpenChange={(o) => !o && setAdjusting(null)}>
          <DialogContent size="lg" title={t('Adjust {{name}}', { name: adjusting.name })}>
            <AdjustmentForm items={list.data ?? [adjusting]} initialItemId={adjusting.inventoryItemId} onDone={() => setAdjusting(null)} />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
