import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { InventoryItemDto } from '@/api/types';
import { FormField, FormGrid } from '@/shared/components/FormField';
import { notify } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Input, Select } from '@/shared/components/ui/input';
import { formatQty } from '@/shared/lib/money';
import { applyServerErrors } from '@/shared/lib/formErrors';
import { useAdjustStock } from '../hooks';
import { adjustmentSchema, type AdjustmentForm as Form } from '../schemas';

/** Stock adjustment or wastage entry with a mandatory reason (FR-INV-04). */
export function AdjustmentForm({
  items,
  initialItemId,
  onDone,
}: {
  items: InventoryItemDto[];
  initialItemId?: number;
  onDone?: () => void;
}) {
  const { t } = useTranslation();
  const adjust = useAdjustStock();
  const form = useForm<Form>({
    resolver: zodResolver(adjustmentSchema),
    defaultValues: { inventoryItemId: initialItemId ?? 0, type: 'Wastage', quantity: Number.NaN, reason: '' },
  });
  const e = form.formState.errors;
  const msg = (m?: string) => (m ? t(m) : undefined);
  const [itemId, type, quantity] = form.watch(['inventoryItemId', 'type', 'quantity']);
  const item = items.find((i) => i.inventoryItemId === Number(itemId));
  const after =
    item && Number.isFinite(quantity) ? item.currentStock + (type === 'Wastage' ? -quantity : quantity) : null;

  const submit = form.handleSubmit(async (v) => {
    try {
      await adjust.mutateAsync({ ...v, reason: v.reason.trim(), rowVersion: item?.rowVersion ?? null });
      notify.success(v.type === 'Wastage' ? t('Wastage recorded') : t('Stock adjusted'));
      form.reset({ inventoryItemId: v.inventoryItemId, type: v.type, quantity: Number.NaN, reason: '' });
      onDone?.();
    } catch (err) {
      applyServerErrors(form, err);
    }
  });

  return (
    <form onSubmit={(ev) => void submit(ev)} noValidate className="space-y-4">
      <FormGrid>
        <FormField label={t('Item')} error={msg(e.inventoryItemId?.message)}>
          <Select {...form.register('inventoryItemId', { valueAsNumber: true })}>
            <option value={0}>{t('Choose…')}</option>
            {items.map((i) => (
              <option key={i.inventoryItemId} value={i.inventoryItemId}>
                {i.name} ({formatQty(i.currentStock)} {i.unit})
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label={t('Type')}>
          <Select {...form.register('type')}>
            <option value="Wastage">{t('Wastage (spoiled, spilled, expired)')}</option>
            <option value="Adjustment">{t('Adjustment (stock count correction)')}</option>
          </Select>
        </FormField>
        <FormField
          label={type === 'Wastage' ? t('Quantity wasted') : t('Change in quantity')}
          hint={type === 'Adjustment' ? t('Positive adds stock, negative removes it') : undefined}
          error={msg(e.quantity?.message)}
        >
          <Input
            type="number"
            step="0.001"
            inputMode="decimal"
            {...form.register('quantity', { valueAsNumber: true })}
          />
        </FormField>
        <FormField label={t('Reason')} error={msg(e.reason?.message)}>
          <Input maxLength={200} {...form.register('reason')} />
        </FormField>
      </FormGrid>
      {item && after !== null && (
        <p className="text-sm" aria-live="polite">
          {t('Stock after this entry')}:{' '}
          <strong className={after < 0 ? 'text-danger' : undefined}>
            {formatQty(after)} {item.unit}
          </strong>
        </p>
      )}
      <div className="flex justify-end">
        <Button type="submit" loading={adjust.isPending}>
          {t('Save entry')}
        </Button>
      </div>
    </form>
  );
}
