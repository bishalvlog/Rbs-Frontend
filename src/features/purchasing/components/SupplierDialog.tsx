import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { SupplierDto } from '@/api/types';
import { FormField, FormGrid } from '@/shared/components/FormField';
import { notify } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/shared/components/ui/dialog';
import { Input, Textarea } from '@/shared/components/ui/input';
import { Switch } from '@/shared/components/ui/misc';
import { applyServerErrors } from '@/shared/lib/formErrors';
import { useSaveSupplier } from '../hooks';
import { supplierSchema, type SupplierForm } from '../schemas';

export function SupplierDialog({ supplier, onClose }: { supplier?: SupplierDto; onClose: () => void }) {
  const { t } = useTranslation();
  const save = useSaveSupplier();
  const form = useForm<SupplierForm>({
    resolver: zodResolver(supplierSchema),
    defaultValues: {
      name: supplier?.name ?? '',
      contactPerson: supplier?.contactPerson ?? '',
      phone: supplier?.phone ?? '',
      email: supplier?.email ?? '',
      panVatNo: supplier?.panVatNo ?? '',
      address: supplier?.address ?? '',
      isActive: supplier?.isActive ?? true,
      allOutlets: supplier?.allOutlets ?? false,
    },
  });
  const e = form.formState.errors;
  const msg = (m?: string) => (m ? t(m) : undefined);
  const blank = (s: string) => s.trim() || null;
  const submit = form.handleSubmit(async (v) => {
    try {
      await save.mutateAsync({
        id: supplier?.supplierId,
        body: {
          ...v,
          name: v.name.trim(),
          contactPerson: blank(v.contactPerson),
          phone: blank(v.phone),
          email: blank(v.email),
          panVatNo: blank(v.panVatNo),
          address: blank(v.address),
        },
      });
      notify.success(t('Supplier saved'));
      onClose();
    } catch (err) {
      applyServerErrors(form, err);
    }
  });
  const toggle = (name: 'isActive' | 'allOutlets', label: string) => (
    <Controller
      control={form.control}
      name={name}
      render={({ field }) => (
        <label className="border-border rounded-input flex min-h-11 items-center justify-between border px-3 text-sm">
          {label}
          <Switch checked={field.value} onCheckedChange={field.onChange} />
        </label>
      )}
    />
  );
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={supplier ? t('Edit supplier') : t('New supplier')}>
        <form onSubmit={(ev) => void submit(ev)} noValidate>
          <FormGrid>
            <FormField label={t('Name')} error={msg(e.name?.message)}>
              <Input {...form.register('name')} />
            </FormField>
            <FormField label={t('Contact person')} error={msg(e.contactPerson?.message)}>
              <Input {...form.register('contactPerson')} />
            </FormField>
            <FormField label={t('Phone')} error={msg(e.phone?.message)}>
              <Input inputMode="tel" {...form.register('phone')} />
            </FormField>
            <FormField label={t('Email')} error={msg(e.email?.message)}>
              <Input type="email" {...form.register('email')} />
            </FormField>
            <FormField label={t('PAN/VAT number')} error={msg(e.panVatNo?.message)}>
              <Input inputMode="numeric" maxLength={9} {...form.register('panVatNo')} />
            </FormField>
            <FormField label={t('Address')} error={msg(e.address?.message)}>
              <Textarea {...form.register('address')} />
            </FormField>
            {toggle('isActive', t('Active'))}
            {toggle('allOutlets', t('Shared with all outlets'))}
          </FormGrid>
          <DialogFooter>
            <Button variant="secondary" onClick={onClose}>
              {t('Cancel')}
            </Button>
            <Button type="submit" loading={save.isPending} disabled={!!supplier && !form.formState.isDirty}>
              {t('Save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
