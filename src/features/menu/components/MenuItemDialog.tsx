import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { MenuCategoryDto, MenuItemDto } from '@/api/types';
import { FormField, FormGrid } from '@/shared/components/FormField';
import { notify } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/shared/components/ui/dialog';
import { Input, Select, Textarea } from '@/shared/components/ui/input';
import { Badge, Checkbox, Switch } from '@/shared/components/ui/misc';
import { applyServerErrors } from '@/shared/lib/formErrors';
import { useActiveStations, useModifierGroups, useSaveItem, useTaxes } from '../hooks';
import { menuItemSchema, type MenuItemForm } from '../schemas';

/**
 * Add or edit a menu item (FR-MNU-01): code, price, tax, kitchen station, veg flag, service charge, image, kitchen prep
 * time (drives the KDS countdown) and the add-on groups offered with it.
 */
export function MenuItemDialog({
  item,
  categories,
  defaultCategoryId,
  onClose,
}: {
  item?: MenuItemDto;
  categories: MenuCategoryDto[];
  defaultCategoryId?: number;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const taxes = useTaxes();
  const stations = useActiveStations();
  const save = useSaveItem();
  const groups = useModifierGroups();
  const form = useForm<MenuItemForm>({
    resolver: zodResolver(menuItemSchema),
    defaultValues: {
      categoryId: item?.categoryId ?? defaultCategoryId ?? categories[0]?.categoryId ?? 0,
      code: item?.code ?? '',
      name: item?.name ?? '',
      description: item?.description ?? '',
      price: item?.price ?? 0,
      taxId: item?.taxId ? String(item.taxId) : '',
      kitchenStationId: item?.kitchenStationId ?? 0,
      isVeg: item?.isVeg ?? false,
      isServiceChargeable: item?.isServiceChargeable ?? true,
      isAvailable: item?.isAvailable ?? true,
      imageUrl: item?.imageUrl ?? '',
      sortOrder: item?.sortOrder ?? 0,
      prepMinutes: item?.prepMinutes ?? null,
      // modifierGroupIds lists every linked group, inactive ones included; modifierGroups only the active ones
      modifierGroupIds: item?.modifierGroupIds ?? (item?.modifierGroups ?? []).map((g) => g.modifierGroupId),
    },
  });
  const e = form.formState.errors;
  const msg = (m?: string) => (m ? t(m) : undefined);

  const submit = form.handleSubmit(async (v) => {
    try {
      await save.mutateAsync({
        id: item?.menuItemId,
        body: {
          ...v,
          code: v.code.trim().toUpperCase(),
          name: v.name.trim(),
          description: v.description.trim() || null,
          taxId: v.taxId ? Number(v.taxId) : null,
          imageUrl: v.imageUrl || null,
        },
      });
      notify.success(t('Menu item saved'));
      onClose();
    } catch (err) {
      applyServerErrors(form, err);
    }
  });

  const toggle = (name: 'isVeg' | 'isServiceChargeable' | 'isAvailable', label: string) => (
    <Controller
      control={form.control}
      name={name}
      render={({ field }) => (
        <label className="border-border rounded-input flex min-h-11 items-center justify-between gap-3 border px-3">
          <span className="text-sm">{label}</span>
          <Switch checked={field.value} onCheckedChange={field.onChange} />
        </label>
      )}
    />
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" sheet title={item ? t('Edit menu item') : t('New menu item')}>
        <form onSubmit={(ev) => void submit(ev)} noValidate>
          <FormGrid>
            <FormField label={t('Name')} error={msg(e.name?.message)}>
              <Input {...form.register('name')} />
            </FormField>
            <FormField label={t('Code')} hint={t('Typed at the POS for quick entry')} error={msg(e.code?.message)}>
              <Input className="uppercase" {...form.register('code')} />
            </FormField>
            <FormField label={t('Category')} error={msg(e.categoryId?.message)}>
              <Select {...form.register('categoryId', { valueAsNumber: true })}>
                {categories.map((c) => (
                  <option key={c.categoryId} value={c.categoryId}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label={t('Price (Rs)')} hint={t('Before VAT and service charge')} error={msg(e.price?.message)}>
              <Input
                inputMode="decimal"
                type="number"
                step="0.01"
                min="0"
                {...form.register('price', { valueAsNumber: true })}
              />
            </FormField>
            <FormField label={t('Tax')} hint={t('Most items carry VAT; choose exempt only for non-taxable goods')}>
              <Select {...form.register('taxId')}>
                <option value="">{t('VAT exempt')}</option>
                {(taxes.data ?? [])
                  .filter((x) => x.isActive)
                  .map((x) => (
                    <option key={x.taxId} value={x.taxId}>
                      {x.name} ({x.rate}%)
                    </option>
                  ))}
              </Select>
            </FormField>
            <FormField label={t('Kitchen station')} error={msg(e.kitchenStationId?.message)}>
              <Select {...form.register('kitchenStationId', { valueAsNumber: true })}>
                <option value={0}>{t('Choose…')}</option>
                {(stations.data ?? []).map((s) => (
                  <option key={s.kitchenStationId} value={s.kitchenStationId}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label={t('Description')} className="tablet:col-span-2" error={msg(e.description?.message)}>
              <Textarea maxLength={500} {...form.register('description')} />
            </FormField>
            <FormField label={t('Image address')} error={msg(e.imageUrl?.message)}>
              <Input type="url" placeholder="https://" {...form.register('imageUrl')} />
            </FormField>
            <FormField label={t('Sort order')} error={msg(e.sortOrder?.message)}>
              <Input type="number" min="0" {...form.register('sortOrder', { valueAsNumber: true })} />
            </FormField>
            <FormField
              label={t('Prep time (minutes)')}
              hint={t('Optional. The kitchen screen counts down from it.')}
              error={msg(e.prepMinutes?.message)}
            >
              <Input
                type="number"
                inputMode="numeric"
                min="0"
                max="240"
                step="1"
                {...form.register('prepMinutes', {
                  setValueAs: (v: unknown) => (v === '' || v == null ? null : Number(v)),
                })}
              />
            </FormField>
            <Controller
              control={form.control}
              name="modifierGroupIds"
              render={({ field }) => {
                const list = (groups.data ?? []).filter((g) => g.isActive || field.value.includes(g.modifierGroupId));
                const toggleId = (id: number, on: boolean) =>
                  field.onChange(on ? [...field.value, id] : field.value.filter((x) => x !== id));
                return (
                  <fieldset className="tablet:col-span-2 space-y-1">
                    <legend className="text-ink text-sm font-medium">{t('Add-on groups')}</legend>
                    {groups.isLoading ? (
                      <p className="text-muted text-sm">{t('Loading')}</p>
                    ) : list.length === 0 ? (
                      <p className="text-muted text-sm">
                        {t('No add-on groups yet. Create them under Menu, Add-on groups.')}
                      </p>
                    ) : (
                      <div className="border-border tablet:grid-cols-2 rounded-input grid max-h-48 overflow-y-auto border p-1">
                        {list.map((g) => (
                          <label
                            key={g.modifierGroupId}
                            className="hover:bg-canvas rounded-input flex min-h-11 cursor-pointer items-center gap-3 px-2 text-sm"
                          >
                            <Checkbox
                              checked={field.value.includes(g.modifierGroupId)}
                              onCheckedChange={(v) => toggleId(g.modifierGroupId, v === true)}
                            />
                            <span className="min-w-0 flex-1 truncate">
                              {g.name}
                              <span className="text-muted"> ({g.options.length})</span>
                            </span>
                            {!g.isActive && <Badge>{t('Hidden')}</Badge>}
                          </label>
                        ))}
                      </div>
                    )}
                  </fieldset>
                );
              }}
            />
            {toggle('isVeg', t('Vegetarian'))}
            {toggle('isServiceChargeable', t('Service charge applies'))}
            {toggle('isAvailable', t('Available to order'))}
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
