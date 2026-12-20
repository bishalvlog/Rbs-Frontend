import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { fieldErrors, isProblem } from '@/api/problem';
import type { CustomerDto } from '@/api/types';
import { DateField } from '@/shared/components/DateInput';
import { FormField, FormGrid } from '@/shared/components/FormField';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/shared/components/ui/dialog';
import { Input, Textarea } from '@/shared/components/ui/input';
import { todayIso } from '@/shared/lib/dates';
import { useSaveCustomer } from '../hooks';
import { CUSTOMER_LIMITS, customerSchema, type CustomerForm } from '../schemas';

export function CustomerFormDialog({ customer, onClose }: { customer?: CustomerDto; onClose: () => void }) {
  const { t } = useTranslation();
  const save = useSaveCustomer();
  const form = useForm<CustomerForm>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      fullName: customer?.fullName ?? '',
      phone: customer?.phone ?? '',
      email: customer?.email ?? '',
      panNo: customer?.panNo ?? '',
      address: customer?.address ?? '',
      dateOfBirth: customer?.dateOfBirth ?? '',
    },
  });
  const e = form.formState.errors;
  const submit = form.handleSubmit(async (values) => {
    try {
      await save.mutateAsync({ id: customer?.customerId, values });
      notify.success(t('Customer saved'));
      onClose();
    } catch (err) {
      if (isProblem(err) && err.status === 400)
        Object.entries(fieldErrors(err)).forEach(([k, m]) => form.setError(k as keyof CustomerForm, { message: m }));
      else showProblem(err);
    }
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={customer ? t('Edit customer') : t('New customer')}>
        <form onSubmit={(ev) => void submit(ev)} noValidate>
          <FormGrid>
            <FormField label={t('Full name')} error={e.fullName && t(e.fullName.message!)}>
              <Input maxLength={CUSTOMER_LIMITS.fullName} {...form.register('fullName')} />
            </FormField>
            <FormField label={t('Phone')} error={e.phone && t(e.phone.message!)}>
              <Input inputMode="tel" {...form.register('phone')} />
            </FormField>
            <FormField label={t('Email')} error={e.email && t(e.email.message!)}>
              <Input type="email" {...form.register('email')} />
            </FormField>
            <FormField label={t('PAN')} error={e.panNo && t(e.panNo.message!)}>
              <Input inputMode="numeric" maxLength={9} {...form.register('panNo')} />
            </FormField>
            <FormField label={t('Date of birth')} error={e.dateOfBirth && t(e.dateOfBirth.message!)}>
              <DateField control={form.control} name="dateOfBirth" max={todayIso()} />
            </FormField>
            <FormField label={t('Address')} className="tablet:col-span-2" error={e.address && t(e.address.message!)}>
              <Textarea maxLength={CUSTOMER_LIMITS.address} {...form.register('address')} />
            </FormField>
          </FormGrid>
          <DialogFooter>
            <Button variant="secondary" onClick={onClose}>
              {t('Cancel')}
            </Button>
            <Button type="submit" loading={save.isPending} disabled={!!customer && !form.formState.isDirty}>
              {t('Save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
