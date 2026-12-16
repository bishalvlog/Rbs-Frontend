import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { DiscountDto } from '@/api/types';
import { DataTable } from '@/shared/components/DataTable';
import { DualDate } from '@/shared/components/DualDate';
import { FormDialog } from '@/shared/components/FormDialog';
import { FormField, FormGrid, SwitchField } from '@/shared/components/FormField';
import { Money } from '@/shared/components/Money';
import { PageHeader } from '@/shared/components/PageHeader';
import { notify } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Input, Select } from '@/shared/components/ui/input';
import { Badge } from '@/shared/components/ui/misc';
import { kathmanduInputToUtc, utcToKathmanduInput } from '@/shared/lib/dates';
import { applyServerErrors } from '@/shared/lib/formErrors';
import { blankToNull } from '@/shared/lib/validation';
import { adminApi, type DiscountInput } from '../api';
import { ActiveBadge } from '../components/ActiveBadge';
import { useAdminMutation, useDiscountList } from '../hooks';
import { discountSchema, type DiscountForm } from '../schemas';

/** Discount schemes and coupons (FR-BIL-05 setup): percentage or flat, minimum bill, cap, validity and approval. */
export function Component() {
  const { t } = useTranslation();
  const list = useDiscountList();
  const [editing, setEditing] = useState<{ discount?: DiscountDto } | null>(null);
  return (
    <div>
      <PageHeader
        title={t('Discounts')}
        actions={
          <Button onClick={() => setEditing({})}>
            <Plus />
            {t('New discount')}
          </Button>
        }
      />
      <DataTable<DiscountDto>
        data={list.data}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => void list.refetch()}
        emptyTitle={t('No discount schemes')}
        onRowClick={(d) => setEditing({ discount: d })}
        columns={[
          {
            header: t('Name'),
            accessorKey: 'name',
            cell: (c) => <span className="font-medium">{c.row.original.name}</span>,
          },
          { header: t('Coupon code'), accessorKey: 'code' },
          {
            header: t('Value'),
            accessorKey: 'value',
            cell: (c) =>
              c.row.original.discountType === 'Percentage' ? (
                `${c.row.original.value}%`
              ) : (
                <Money value={c.row.original.value} />
              ),
          },
          {
            header: t('Min. bill'),
            accessorKey: 'minBillAmount',
            cell: (c) => <Money value={c.row.original.minBillAmount} />,
          },
          {
            header: t('Cap'),
            accessorKey: 'maxDiscountAmount',
            cell: (c) => (c.row.original.maxDiscountAmount ? <Money value={c.row.original.maxDiscountAmount} /> : '—'),
          },
          {
            header: t('Valid from'),
            accessorKey: 'validFrom',
            cell: (c) => <DualDate value={c.row.original.validFrom} />,
          },
          { header: t('Valid to'), accessorKey: 'validTo', cell: (c) => <DualDate value={c.row.original.validTo} /> },
          {
            header: t('Status'),
            accessorKey: 'isActive',
            cell: (c) => (
              <span className="flex flex-wrap gap-1">
                <ActiveBadge active={c.row.original.isActive} />
                {c.row.original.requiresApproval && <Badge tone="warning">{t('Needs approval')}</Badge>}
                {!c.row.original.outletId && <Badge tone="info">{t('All outlets')}</Badge>}
              </span>
            ),
          },
        ]}
      />
      {editing && <DiscountDialog discount={editing.discount} onClose={() => setEditing(null)} />}
    </div>
  );
}

function DiscountDialog({ discount, onClose }: { discount?: DiscountDto; onClose: () => void }) {
  const { t } = useTranslation();
  const save = useAdminMutation(
    (body: DiscountInput) => adminApi.discounts.save(discount?.discountId, body),
    ['discounts'],
  );
  const form = useForm<DiscountForm>({
    resolver: zodResolver(discountSchema),
    defaultValues: {
      name: discount?.name ?? '',
      code: discount?.code ?? '',
      discountType: discount?.discountType ?? 'Percentage',
      value: discount?.value ?? 10,
      minBillAmount: discount?.minBillAmount ?? 0,
      maxDiscountAmount: discount?.maxDiscountAmount ?? null,
      validFrom: utcToKathmanduInput(discount?.validFrom ?? new Date()),
      validTo: discount?.validTo ? utcToKathmanduInput(discount.validTo) : '',
      requiresApproval: discount?.requiresApproval ?? false,
      isActive: discount?.isActive ?? true,
      allOutlets: discount ? !discount.outletId : false,
    },
  });
  const e = form.formState.errors;
  const msg = (m?: string) => (m ? t(m) : undefined);
  const type = form.watch('discountType');
  const submit = form.handleSubmit(async (v) => {
    try {
      await save.mutateAsync({
        ...v,
        name: v.name.trim(),
        code: blankToNull(v.code)?.toUpperCase() ?? null,
        validFrom: kathmanduInputToUtc(v.validFrom),
        validTo: v.validTo ? kathmanduInputToUtc(v.validTo) : null,
      });
      notify.success(t('Discount saved'));
      onClose();
    } catch (err) {
      applyServerErrors(form, err);
    }
  });
  return (
    <FormDialog
      title={discount ? t('Edit discount') : t('New discount')}
      pending={save.isPending}
      unchanged={!!discount && !form.formState.isDirty}
      onSubmit={(ev) => void submit(ev)}
      onClose={onClose}
    >
      <FormGrid>
        <FormField label={t('Name')} error={msg(e.name?.message)}>
          <Input {...form.register('name')} />
        </FormField>
        <FormField
          label={t('Coupon code')}
          hint={t('Optional; cashiers can type it at billing')}
          error={msg(e.code?.message)}
        >
          <Input className="uppercase" maxLength={30} {...form.register('code')} />
        </FormField>
        <FormField label={t('Type')}>
          <Select {...form.register('discountType')}>
            <option value="Percentage">{t('Percentage')}</option>
            <option value="FlatAmount">{t('Flat amount')}</option>
          </Select>
        </FormField>
        <FormField label={type === 'Percentage' ? t('Value (%)') : t('Value (Rs)')} error={msg(e.value?.message)}>
          <Input type="number" step="0.01" inputMode="decimal" {...form.register('value', { valueAsNumber: true })} />
        </FormField>
        <FormField label={t('Minimum bill (Rs)')} error={msg(e.minBillAmount?.message)}>
          <Input
            type="number"
            step="0.01"
            inputMode="decimal"
            {...form.register('minBillAmount', { valueAsNumber: true })}
          />
        </FormField>
        <FormField
          label={t('Maximum discount (Rs)')}
          hint={t('Leave empty for no cap')}
          error={msg(e.maxDiscountAmount?.message)}
        >
          <Input
            type="number"
            step="0.01"
            inputMode="decimal"
            {...form.register('maxDiscountAmount', {
              setValueAs: (v: string) => (v === '' || v === null ? null : Number(v)),
            })}
          />
        </FormField>
        <FormField label={t('Valid from')} error={msg(e.validFrom?.message)}>
          <Input type="datetime-local" {...form.register('validFrom')} />
        </FormField>
        <FormField label={t('Valid to')} hint={t('Leave empty if open-ended')} error={msg(e.validTo?.message)}>
          <Input type="datetime-local" {...form.register('validTo')} />
        </FormField>
        <SwitchField control={form.control} name="requiresApproval" label={t('Needs a manager PIN')} />
        <SwitchField control={form.control} name="isActive" label={t('Active')} />
        <SwitchField control={form.control} name="allOutlets" label={t('Valid at all outlets')} />
      </FormGrid>
    </FormDialog>
  );
}
