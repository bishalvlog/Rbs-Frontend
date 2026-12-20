import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { qk } from '@/api/queryKeys';
import type { TableDto } from '@/api/types';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { DataTable } from '@/shared/components/DataTable';
import { FormDialog } from '@/shared/components/FormDialog';
import { FormField, FormGrid } from '@/shared/components/FormField';
import { PageHeader } from '@/shared/components/PageHeader';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { applyServerErrors } from '@/shared/lib/formErrors';
import { adminApi, type TableInput } from '../api';
import { useAdminMutation, useTableList } from '../hooks';
import { tableSchema, type TableForm } from '../schemas';

/** Tables and areas (FR-TBL-01 setup). */
export function Component() {
  const { t } = useTranslation();
  const list = useTableList();
  const [editing, setEditing] = useState<{ table?: TableDto } | null>(null);
  const [deleting, setDeleting] = useState<TableDto | null>(null);
  const remove = useAdminMutation((id: number) => adminApi.tables.remove(id), qk.tables.all);
  const areas = [...new Set((list.data ?? []).map((x) => x.area))];
  return (
    <div>
      <PageHeader
        title={t('Tables')}
        actions={
          <Button onClick={() => setEditing({})}>
            <Plus />
            {t('New table')}
          </Button>
        }
      />
      <DataTable<TableDto>
        data={list.data}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => void list.refetch()}
        emptyTitle={t('No tables yet')}
        csvName="tables"
        onRowClick={(x) => setEditing({ table: x })}
        columns={[
          { header: t('Table'), accessorKey: 'tableNo' },
          { header: t('Area'), accessorKey: 'area' },
          { header: t('Seats'), accessorKey: 'capacity' },
          { header: t('Sort order'), accessorKey: 'sortOrder' },
          {
            header: t('Status now'),
            accessorKey: 'status',
            cell: (c) => <StatusBadge status={c.row.original.status} />,
          },
          {
            id: 'actions',
            header: '',
            enableSorting: false,
            cell: (c) => (
              <Button
                size="icon"
                variant="danger-outline"
                aria-label={t('Delete table {{no}}', { no: c.row.original.tableNo })}
                onClick={(ev) => {
                  ev.stopPropagation();
                  setDeleting(c.row.original);
                }}
              >
                <Trash2 />
              </Button>
            ),
          },
        ]}
      />
      {editing && (
        <TableDialog
          table={editing.table}
          areas={areas}
          count={list.data?.length ?? 0}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t('Delete table {{no}}?', { no: deleting?.tableNo ?? '' })}
        description={t('A table with an open order cannot be deleted. Past bills keep the table number.')}
        confirmLabel={t('Delete')}
        danger
        onConfirm={async () => {
          try {
            await remove.mutateAsync(deleting!.tableId);
            notify.success(t('Table deleted'));
          } catch (e) {
            showProblem(e);
            throw e;
          }
        }}
      />
    </div>
  );
}

function TableDialog({
  table,
  areas,
  count,
  onClose,
}: {
  table?: TableDto;
  areas: string[];
  count: number;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const save = useAdminMutation((body: TableInput) => adminApi.tables.save(table?.tableId, body), qk.tables.all);
  const form = useForm<TableForm>({
    resolver: zodResolver(tableSchema),
    defaultValues: {
      tableNo: table?.tableNo ?? '',
      area: table?.area ?? areas[0] ?? 'Main',
      capacity: table?.capacity ?? 4,
      sortOrder: table?.sortOrder ?? count,
    },
  });
  const e = form.formState.errors;
  const msg = (m?: string) => (m ? t(m) : undefined);
  const submit = form.handleSubmit(async (v) => {
    try {
      await save.mutateAsync({ ...v, tableNo: v.tableNo.trim(), area: v.area.trim() });
      notify.success(t('Table saved'));
      onClose();
    } catch (err) {
      applyServerErrors(form, err);
    }
  });
  return (
    <FormDialog
      title={table ? t('Edit table') : t('New table')}
      pending={save.isPending}
      unchanged={!!table && !form.formState.isDirty}
      onSubmit={(ev) => void submit(ev)}
      onClose={onClose}
    >
      <FormGrid>
        <FormField label={t('Table number')} error={msg(e.tableNo?.message)}>
          <Input maxLength={10} {...form.register('tableNo')} />
        </FormField>
        <FormField
          label={t('Area')}
          hint={t('Floor or section, for example Ground, Rooftop')}
          error={msg(e.area?.message)}
        >
          <Input list="table-areas" {...form.register('area')} />
        </FormField>
        <FormField label={t('Seats')} error={msg(e.capacity?.message)}>
          <Input type="number" min="1" max="50" {...form.register('capacity', { valueAsNumber: true })} />
        </FormField>
        <FormField label={t('Sort order')} error={msg(e.sortOrder?.message)}>
          <Input type="number" min="0" {...form.register('sortOrder', { valueAsNumber: true })} />
        </FormField>
      </FormGrid>
      <datalist id="table-areas">
        {areas.map((a) => (
          <option key={a} value={a} />
        ))}
      </datalist>
    </FormDialog>
  );
}
