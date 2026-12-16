import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { InventoryItemDto } from '@/api/types';
import { FormField, FormGrid } from '@/shared/components/FormField';
import { notify } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/shared/components/ui/dialog';
import { Input } from '@/shared/components/ui/input';
import { applyServerErrors } from '@/shared/lib/formErrors';
import { useSaveInventoryItem } from '../hooks';
import { inventoryItemSchema, type InventoryItemForm } from '../schemas';

/** Raw material (FR-INV-01). Opening stock is only entered once; later changes go through adjustments. */
export function InventoryItemDialog({ item, onClose }: { item?: InventoryItemDto; onClose: () => void }) {
  const { t } = useTranslation();
  const save = useSaveInventoryItem();
  const form = useForm<InventoryItemForm>({
    resolver: zodResolver(inventoryItemSchema),
    defaultValues: {
      name: item?.name ?? '',
      unit: item?.unit ?? '',
      reorderLevel: item?.reorderLevel ?? 0,
      averageCost: item?.averageCost ?? 0,
      openingStock: 0,
    },
  });
  const e = form.formState.errors;
  const msg = (m?: string) => (m ? t(m) : undefined);
  const submit = form.handleSubmit(async (v) => {
    try {
      await save.mutateAsync({
        id: item?.inventoryItemId,
        body: {
          name: v.name.trim(),
          unit: v.unit.trim(),
          reorderLevel: v.reorderLevel,
          averageCost: v.averageCost,
          openingStock: item ? null : v.openingStock,
          rowVersion: item?.rowVersion ?? null,
        },
      });
      notify.success(t('Stock item saved'));
      onClose();
    } catch (err) {
      applyServerErrors(form, err);
    }
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={item ? t('Edit stock item') : t('New stock item')}>
        <form onSubmit={(ev) => void submit(ev)} noValidate>
          <FormGrid>
            <FormField label={t('Name')} error={msg(e.name?.message)}>
              <Input {...form.register('name')} />
            </FormField>
            <FormField label={t('Unit')} hint={t('For example kg, ltr, pcs')} error={msg(e.unit?.message)}>
              <Input maxLength={10} {...form.register('unit')} />
            </FormField>
            <FormField
              label={t('Reorder level')}
              hint={t('A low-stock alert is raised at or below this quantity')}
              error={msg(e.reorderLevel?.message)}
            >
              <Input
                type="number"
                min="0"
                step="0.001"
                inputMode="decimal"
                {...form.register('reorderLevel', { valueAsNumber: true })}
              />
            </FormField>
            <FormField
              label={t('Average cost per unit (Rs)')}
              hint={item ? t('Updated automatically when goods are received') : undefined}
              error={msg(e.averageCost?.message)}
            >
              <Input
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                {...form.register('averageCost', { valueAsNumber: true })}
              />
            </FormField>
            {!item && (
              <FormField label={t('Opening stock')} error={msg(e.openingStock?.message)}>
                <Input
                  type="number"
                  min="0"
                  step="0.001"
                  inputMode="decimal"
                  {...form.register('openingStock', { valueAsNumber: true })}
                />
              </FormField>
            )}
          </FormGrid>
          <DialogFooter>
            <Button variant="secondary" onClick={onClose}>
              {t('Cancel')}
            </Button>
            <Button type="submit" loading={save.isPending} disabled={!!item && !form.formState.isDirty}>
              {t('Save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
