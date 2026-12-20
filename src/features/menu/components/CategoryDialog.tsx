import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { MenuCategoryDto } from '@/api/types';
import { FormField } from '@/shared/components/FormField';
import { notify } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/shared/components/ui/dialog';
import { Input, Select } from '@/shared/components/ui/input';
import { Switch } from '@/shared/components/ui/misc';
import { applyServerErrors } from '@/shared/lib/formErrors';
import { useSaveCategory } from '../hooks';
import { categorySchema, type CategoryForm } from '../schemas';

export function CategoryDialog({
  category,
  categories,
  onClose,
}: {
  category?: MenuCategoryDto;
  categories: MenuCategoryDto[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const save = useSaveCategory();
  const form = useForm<CategoryForm>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: category?.name ?? '',
      parentCategoryId: category?.parentCategoryId ? String(category.parentCategoryId) : '',
      sortOrder: category?.sortOrder ?? categories.length,
      isActive: category?.isActive ?? true,
    },
  });
  const e = form.formState.errors;
  const submit = form.handleSubmit(async (v) => {
    try {
      await save.mutateAsync({
        id: category?.categoryId,
        body: { ...v, name: v.name.trim(), parentCategoryId: v.parentCategoryId ? Number(v.parentCategoryId) : null },
      });
      notify.success(t('Category saved'));
      onClose();
    } catch (err) {
      applyServerErrors(form, err);
    }
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={category ? t('Edit category') : t('New category')}>
        <form onSubmit={(ev) => void submit(ev)} noValidate className="space-y-4">
          <FormField label={t('Name')} error={e.name?.message && t(e.name.message)}>
            <Input {...form.register('name')} />
          </FormField>
          <FormField label={t('Parent category')}>
            <Select {...form.register('parentCategoryId')}>
              <option value="">{t('None (top level)')}</option>
              {categories
                .filter((c) => c.categoryId !== category?.categoryId && !c.parentCategoryId)
                .map((c) => (
                  <option key={c.categoryId} value={c.categoryId}>
                    {c.name}
                  </option>
                ))}
            </Select>
          </FormField>
          <FormField label={t('Sort order')}>
            <Input type="number" min="0" {...form.register('sortOrder', { valueAsNumber: true })} />
          </FormField>
          <Controller
            control={form.control}
            name="isActive"
            render={({ field }) => (
              <label className="border-border rounded-input flex min-h-11 items-center justify-between border px-3 text-sm">
                {t('Shown at the POS')}
                <Switch checked={field.value} onCheckedChange={field.onChange} />
              </label>
            )}
          />
          <DialogFooter>
            <Button variant="secondary" onClick={onClose}>
              {t('Cancel')}
            </Button>
            <Button type="submit" loading={save.isPending} disabled={!!category && !form.formState.isDirty}>
              {t('Save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
