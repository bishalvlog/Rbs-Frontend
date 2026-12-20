import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { qk } from '@/api/queryKeys';
import type { TaxDto } from '@/api/types';
import { DataTable } from '@/shared/components/DataTable';
import { DualDate } from '@/shared/components/DualDate';
import { FormDialog } from '@/shared/components/FormDialog';
import { DateField } from '@/shared/components/DateInput';
import { FormField, FormGrid, SwitchField } from '@/shared/components/FormField';
import { PageHeader } from '@/shared/components/PageHeader';
import { notify } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { todayIso } from '@/shared/lib/dates';
import { applyServerErrors } from '@/shared/lib/formErrors';
import { adminApi, type TaxInput } from '../api';
import { ActiveBadge } from '../components/ActiveBadge';
import { useAdminMutation, useTaxList } from '../hooks';
import { taxSchema, type TaxForm } from '../schemas';

/** Tax rates with effective dates (FR-ADM-02); a rate change is a new row so old bills keep their rate. */
export function Component() {
  const { t } = useTranslation();
  const list = useTaxList();
  const [editing, setEditing] = useState<{ tax?: TaxDto } | null>(null);
  return (
    <div>
      <PageHeader
        title={t('Taxes')}
        actions={
          <Button onClick={() => setEditing({})}>
            <Plus />
            {t('New tax rate')}
          </Button>
        }
      />
      <DataTable<TaxDto>
        data={list.data}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => void list.refetch()}
        emptyTitle={t('No tax rates')}
        onRowClick={(x) => setEditing({ tax: x })}
        columns={[
          { header: t('Name'), accessorKey: 'name' },
          { header: t('Rate'), accessorKey: 'rate', cell: (c) => `${c.row.original.rate}%` },
          {
            header: t('Price includes tax'),
            accessorKey: 'isInclusive',
            cell: (c) => (c.row.original.isInclusive ? t('Yes') : t('No')),
          },
          {
            header: t('From'),
            accessorKey: 'effectiveFrom',
            cell: (c) => <DualDate value={c.row.original.effectiveFrom} />,
          },
          { header: t('To'), accessorKey: 'effectiveTo', cell: (c) => <DualDate value={c.row.original.effectiveTo} /> },
          {
            header: t('Status'),
            accessorKey: 'isActive',
            cell: (c) => <ActiveBadge active={c.row.original.isActive} />,
          },
        ]}
      />
      {editing && <TaxDialog tax={editing.tax} onClose={() => setEditing(null)} />}
    </div>
  );
}

function TaxDialog({ tax, onClose }: { tax?: TaxDto; onClose: () => void }) {
  const { t } = useTranslation();
  const save = useAdminMutation((body: TaxInput) => adminApi.taxes.save(tax?.taxId, body), qk.taxes, qk.menu.all);
  const form = useForm<TaxForm>({
    resolver: zodResolver(taxSchema),
    defaultValues: {
      name: tax?.name ?? '',
      rate: tax?.rate ?? 13,
      isInclusive: tax?.isInclusive ?? false,
      effectiveFrom: tax?.effectiveFrom ?? todayIso(),
      effectiveTo: tax?.effectiveTo ?? '',
      isActive: tax?.isActive ?? true,
    },
  });
  const e = form.formState.errors;
  const msg = (m?: string) => (m ? t(m) : undefined);
  const submit = form.handleSubmit(async (v) => {
    try {
      await save.mutateAsync({ ...v, name: v.name.trim(), effectiveTo: v.effectiveTo || null });
      notify.success(t('Tax rate saved'));
      onClose();
    } catch (err) {
      applyServerErrors(form, err);
    }
  });
  return (
    <FormDialog
      title={tax ? t('Edit tax rate') : t('New tax rate')}
      pending={save.isPending}
      unchanged={!!tax && !form.formState.isDirty}
      onSubmit={(ev) => void submit(ev)}
      onClose={onClose}
    >
      <FormGrid>
        <FormField label={t('Name')} error={msg(e.name?.message)}>
          <Input {...form.register('name')} />
        </FormField>
        <FormField label={t('Rate (%)')} error={msg(e.rate?.message)}>
          <Input type="number" step="0.01" inputMode="decimal" {...form.register('rate', { valueAsNumber: true })} />
        </FormField>
        <FormField label={t('Effective from')} error={msg(e.effectiveFrom?.message)}>
          <DateField control={form.control} name="effectiveFrom" clearable={false} />
        </FormField>
        <FormField label={t('Effective to')} hint={t('Leave empty if open-ended')} error={msg(e.effectiveTo?.message)}>
          <DateField control={form.control} name="effectiveTo" />
        </FormField>
        <SwitchField control={form.control} name="isInclusive" label={t('Menu prices include this tax')} />
        <SwitchField control={form.control} name="isActive" label={t('Active')} />
      </FormGrid>
    </FormDialog>
  );
}
