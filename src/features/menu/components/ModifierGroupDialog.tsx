import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FormField, FormGrid } from '@/shared/components/FormField';
import { notify } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/shared/components/ui/dialog';
import { Input } from '@/shared/components/ui/input';
import { Switch } from '@/shared/components/ui/misc';
import { applyServerErrors } from '@/shared/lib/formErrors';
import type { ModifierGroupAdminDto } from '../api';
import { useSaveModifierGroup } from '../hooks';
import { modifierGroupSchema, type ModifierGroupForm } from '../schemas';

const blankOption = () => ({ modifierId: null, name: '', price: 0, isActive: true });

/**
 * Create or edit an add-on group (e.g. "Extra cheese" or "Crust"): how many options a guest must and may pick, and
 * the options with their prices. Options are ordered with up and down buttons; their order is the sort order sent.
 */
export function ModifierGroupDialog({
  group,
  nextSortOrder,
  onClose,
}: {
  group?: ModifierGroupAdminDto;
  nextSortOrder: number;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const save = useSaveModifierGroup();
  const form = useForm<ModifierGroupForm>({
    resolver: zodResolver(modifierGroupSchema),
    defaultValues: {
      name: group?.name ?? '',
      minSelect: group?.minSelect ?? 0,
      maxSelect: group?.maxSelect ?? 1,
      sortOrder: group?.sortOrder ?? nextSortOrder,
      isActive: group?.isActive ?? true,
      options: group
        ? [...group.options]
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((o) => ({ modifierId: o.modifierId, name: o.name, price: o.price, isActive: o.isActive }))
        : [blankOption()],
    },
  });
  const options = useFieldArray({ control: form.control, name: 'options' });
  const e = form.formState.errors;
  const msg = (m?: string) => (m ? t(m) : undefined);

  const submit = form.handleSubmit(async (v) => {
    try {
      await save.mutateAsync({
        id: group?.modifierGroupId,
        body: {
          name: v.name.trim(),
          minSelect: v.minSelect,
          maxSelect: v.maxSelect,
          sortOrder: v.sortOrder,
          isActive: v.isActive,
          options: v.options.map((o, i) => ({
            modifierId: o.modifierId,
            name: o.name.trim(),
            price: o.price,
            sortOrder: i,
            isActive: o.isActive,
          })),
        },
      });
      notify.success(t('Add-on group saved'));
      onClose();
    } catch (err) {
      applyServerErrors(form, err);
    }
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" sheet title={group ? t('Edit add-on group') : t('New add-on group')}>
        <form onSubmit={(ev) => void submit(ev)} noValidate>
          <FormGrid>
            <FormField label={t('Name')} hint={t('Shown to the waiter, e.g. Toppings')} error={msg(e.name?.message)}>
              <Input {...form.register('name')} />
            </FormField>
            <FormField label={t('Sort order')} error={msg(e.sortOrder?.message)}>
              <Input type="number" min="0" {...form.register('sortOrder', { valueAsNumber: true })} />
            </FormField>
            <FormField
              label={t('Minimum to choose')}
              hint={t('0 makes the group optional')}
              error={msg(e.minSelect?.message)}
            >
              <Input
                type="number"
                min="0"
                inputMode="numeric"
                {...form.register('minSelect', { valueAsNumber: true })}
              />
            </FormField>
            <FormField
              label={t('Maximum to choose')}
              hint={t('1 shows a single choice')}
              error={msg(e.maxSelect?.message)}
            >
              <Input
                type="number"
                min="1"
                inputMode="numeric"
                {...form.register('maxSelect', { valueAsNumber: true })}
              />
            </FormField>
            <Controller
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <label className="border-border rounded-input flex min-h-11 items-center justify-between gap-3 border px-3 text-sm">
                  {t('Offered at the POS')}
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </label>
              )}
            />
          </FormGrid>

          <fieldset className="mt-5">
            <legend className="mb-2 font-semibold">{t('Options')}</legend>
            {e.options?.root?.message || e.options?.message ? (
              <p className="text-danger mb-2 text-sm" role="alert">
                {msg(e.options?.root?.message ?? e.options?.message)}
              </p>
            ) : null}
            <ul className="space-y-2">
              {options.fields.map((f, i) => {
                const oe = e.options?.[i];
                return (
                  <li
                    key={f.id}
                    className="border-border tablet:grid-cols-[minmax(0,1fr)_8rem_auto] rounded-input grid items-start gap-2 border p-2"
                  >
                    <FormField label={t('Option name')} error={msg(oe?.name?.message)}>
                      <Input {...form.register(`options.${i}.name`)} />
                    </FormField>
                    <FormField label={t('Price (Rs)')} error={msg(oe?.price?.message)}>
                      <Input
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        min="0"
                        {...form.register(`options.${i}.price`, { valueAsNumber: true })}
                      />
                    </FormField>
                    <div className="flex items-center gap-1 self-end">
                      <Controller
                        control={form.control}
                        name={`options.${i}.isActive`}
                        render={({ field }) => (
                          <label className="flex min-h-11 items-center gap-2 px-1 text-sm">
                            <Switch checked={field.value} onCheckedChange={field.onChange} />
                            {t('Active')}
                          </label>
                        )}
                      />
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={t('Move option {{n}} up', { n: i + 1 })}
                        disabled={i === 0}
                        onClick={() => options.move(i, i - 1)}
                      >
                        <ArrowUp />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={t('Move option {{n}} down', { n: i + 1 })}
                        disabled={i === options.fields.length - 1}
                        onClick={() => options.move(i, i + 1)}
                      >
                        <ArrowDown />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={t('Remove option {{n}}', { n: i + 1 })}
                        disabled={options.fields.length === 1}
                        onClick={() => options.remove(i)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <Button
              variant="secondary"
              className="mt-2"
              disabled={options.fields.length >= 50}
              onClick={() => options.append(blankOption())}
            >
              <Plus />
              {t('Add option')}
            </Button>
          </fieldset>

          <DialogFooter>
            <Button variant="secondary" onClick={onClose}>
              {t('Cancel')}
            </Button>
            <Button type="submit" loading={save.isPending} disabled={!!group && !form.formState.isDirty}>
              {t('Save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
