import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { qk } from '@/api/queryKeys';
import type { PrinterDto } from '@/api/types';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { DataTable } from '@/shared/components/DataTable';
import { FormDialog } from '@/shared/components/FormDialog';
import { FormField, FormGrid, SwitchField } from '@/shared/components/FormField';
import { PageHeader } from '@/shared/components/PageHeader';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Input, Select } from '@/shared/components/ui/input';
import { applyServerErrors } from '@/shared/lib/formErrors';
import { blankToNull } from '@/shared/lib/validation';
import { adminApi, type PrinterInput } from '../api';
import { ActiveBadge } from '../components/ActiveBadge';
import { useAdminMutation, usePrinters, useStations } from '../hooks';
import { printerSchema, type PrinterForm } from '../schemas';

/** Printers (FR-ADM-01): receipt printers and one per kitchen station for KOTs, 58 or 80 mm paper. */
export function Component() {
  const { t } = useTranslation();
  const list = usePrinters();
  const [editing, setEditing] = useState<{ printer?: PrinterDto } | null>(null);
  const [deleting, setDeleting] = useState<PrinterDto | null>(null);
  const remove = useAdminMutation((id: number) => adminApi.printers.remove(id), qk.printers);
  return (
    <div>
      <PageHeader
        title={t('Printers')}
        actions={
          <Button onClick={() => setEditing({})}>
            <Plus />
            {t('New printer')}
          </Button>
        }
      />
      <DataTable<PrinterDto>
        data={list.data}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => void list.refetch()}
        emptyTitle={t('No printers configured')}
        onRowClick={(p) => setEditing({ printer: p })}
        columns={[
          { header: t('Name'), accessorKey: 'name' },
          { header: t('Address'), accessorKey: 'address' },
          {
            header: t('Used for'),
            accessorKey: 'kitchenStationName',
            cell: (c) => c.row.original.kitchenStationName ?? t('Receipts and bills'),
          },
          { header: t('Paper'), accessorKey: 'paperWidthMm', cell: (c) => `${c.row.original.paperWidthMm} mm` },
          {
            header: t('Status'),
            accessorKey: 'isActive',
            cell: (c) => <ActiveBadge active={c.row.original.isActive} />,
          },
          {
            id: 'actions',
            header: '',
            enableSorting: false,
            cell: (c) => (
              <Button
                size="icon"
                variant="danger-outline"
                aria-label={t('Delete {{name}}', { name: c.row.original.name })}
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
      {editing && <PrinterDialog printer={editing.printer} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t('Delete printer {{name}}?', { name: deleting?.name ?? '' })}
        confirmLabel={t('Delete')}
        danger
        onConfirm={async () => {
          try {
            await remove.mutateAsync(deleting!.printerId);
            notify.success(t('Printer deleted'));
          } catch (e) {
            showProblem(e);
            throw e;
          }
        }}
      />
    </div>
  );
}

function PrinterDialog({ printer, onClose }: { printer?: PrinterDto; onClose: () => void }) {
  const { t } = useTranslation();
  const stations = useStations();
  const save = useAdminMutation((body: PrinterInput) => adminApi.printers.save(printer?.printerId, body), qk.printers);
  const form = useForm<PrinterForm>({
    resolver: zodResolver(printerSchema),
    defaultValues: {
      name: printer?.name ?? '',
      address: printer?.address ?? '',
      kitchenStationId: printer?.kitchenStationId ? String(printer.kitchenStationId) : '',
      paperWidthMm: printer?.paperWidthMm === 58 ? 58 : 80,
      isActive: printer?.isActive ?? true,
    },
  });
  const e = form.formState.errors;
  const msg = (m?: string) => (m ? t(m) : undefined);
  const submit = form.handleSubmit(async (v) => {
    try {
      await save.mutateAsync({
        ...v,
        name: v.name.trim(),
        address: blankToNull(v.address),
        kitchenStationId: v.kitchenStationId ? Number(v.kitchenStationId) : null,
      });
      notify.success(t('Printer saved'));
      onClose();
    } catch (err) {
      applyServerErrors(form, err);
    }
  });
  return (
    <FormDialog
      title={printer ? t('Edit printer') : t('New printer')}
      pending={save.isPending}
      unchanged={!!printer && !form.formState.isDirty}
      onSubmit={(ev) => void submit(ev)}
      onClose={onClose}
    >
      <FormGrid>
        <FormField label={t('Name')} error={msg(e.name?.message)}>
          <Input {...form.register('name')} />
        </FormField>
        <FormField
          label={t('Network address')}
          hint={t('IP or host name, for example 192.168.1.50:9100')}
          error={msg(e.address?.message)}
        >
          <Input {...form.register('address')} />
        </FormField>
        <FormField label={t('Used for')}>
          <Select {...form.register('kitchenStationId')}>
            <option value="">{t('Receipts and bills')}</option>
            {(stations.data ?? []).map((s) => (
              <option key={s.kitchenStationId} value={s.kitchenStationId}>
                {t('KOTs for {{name}}', { name: s.name })}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label={t('Paper width')}>
          <Select {...form.register('paperWidthMm', { valueAsNumber: true })}>
            <option value={80}>80 mm</option>
            <option value={58}>58 mm</option>
          </Select>
        </FormField>
        <SwitchField control={form.control} name="isActive" label={t('Active')} />
      </FormGrid>
    </FormDialog>
  );
}
