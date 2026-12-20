import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { qk } from '@/api/queryKeys';
import type { StaffDto } from '@/api/types';
import { DataTable } from '@/shared/components/DataTable';
import { DualDate } from '@/shared/components/DualDate';
import { FormDialog } from '@/shared/components/FormDialog';
import { DateField } from '@/shared/components/DateInput';
import { FormField, FormGrid, SwitchField } from '@/shared/components/FormField';
import { PageHeader } from '@/shared/components/PageHeader';
import { notify } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Avatar } from '@/shared/components/ui/display';
import { Input } from '@/shared/components/ui/input';
import { todayIso } from '@/shared/lib/dates';
import { applyServerErrors } from '@/shared/lib/formErrors';
import { blankToNull } from '@/shared/lib/validation';
import { adminApi, type StaffInput } from '../api';
import { ActiveBadge } from '../components/ActiveBadge';
import { useAdminMutation, useStaff } from '../hooks';
import { staffSchema, type StaffForm } from '../schemas';

/** Staff records (Staff entity); a staff member may have a user login (linked on the Users screen). */
export function Component() {
  const { t } = useTranslation();
  const list = useStaff();
  const [editing, setEditing] = useState<{ staff?: StaffDto } | null>(null);
  return (
    <div>
      <PageHeader
        title={t('Staff')}
        actions={
          <Button onClick={() => setEditing({})}>
            <Plus />
            {t('New staff member')}
          </Button>
        }
      />
      <DataTable<StaffDto>
        data={list.data}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => void list.refetch()}
        emptyTitle={t('No staff yet')}
        csvName="staff"
        onRowClick={(s) => setEditing({ staff: s })}
        columns={[
          {
            header: t('Name'),
            accessorKey: 'fullName',
            cell: (c) => (
              <span className="flex items-center gap-3">
                <Avatar name={c.row.original.fullName} className="size-9 text-xs" />
                <span className="font-semibold">{c.row.original.fullName}</span>
              </span>
            ),
          },
          { header: t('Designation'), accessorKey: 'designation' },
          { header: t('Phone'), accessorKey: 'phone' },
          { header: t('Joined'), accessorKey: 'joinDate', cell: (c) => <DualDate value={c.row.original.joinDate} /> },
          {
            header: t('Login'),
            accessorKey: 'username',
            cell: (c) => c.row.original.username ?? <span className="text-muted">{t('None')}</span>,
          },
          {
            header: t('Status'),
            accessorKey: 'isActive',
            cell: (c) => <ActiveBadge active={c.row.original.isActive} />,
          },
        ]}
      />
      {editing && <StaffDialog staff={editing.staff} onClose={() => setEditing(null)} />}
    </div>
  );
}

function StaffDialog({ staff, onClose }: { staff?: StaffDto; onClose: () => void }) {
  const { t } = useTranslation();
  const save = useAdminMutation((body: StaffInput) => adminApi.staff.save(staff?.staffId, body), qk.staff, qk.users);
  const form = useForm<StaffForm>({
    resolver: zodResolver(staffSchema),
    defaultValues: {
      fullName: staff?.fullName ?? '',
      designation: staff?.designation ?? '',
      phone: staff?.phone ?? '',
      joinDate: staff?.joinDate ?? '',
      isActive: staff?.isActive ?? true,
    },
  });
  const e = form.formState.errors;
  const msg = (m?: string) => (m ? t(m) : undefined);
  const submit = form.handleSubmit(async (v) => {
    try {
      await save.mutateAsync({
        fullName: v.fullName.trim(),
        designation: blankToNull(v.designation),
        phone: blankToNull(v.phone),
        joinDate: v.joinDate || null,
        isActive: v.isActive,
      });
      notify.success(t('Staff member saved'));
      onClose();
    } catch (err) {
      applyServerErrors(form, err);
    }
  });
  return (
    <FormDialog
      title={staff ? t('Edit staff member') : t('New staff member')}
      pending={save.isPending}
      unchanged={!!staff && !form.formState.isDirty}
      onSubmit={(ev) => void submit(ev)}
      onClose={onClose}
    >
      <FormGrid>
        <FormField label={t('Full name')} error={msg(e.fullName?.message)}>
          <Input {...form.register('fullName')} />
        </FormField>
        <FormField label={t('Designation')} error={msg(e.designation?.message)}>
          <Input {...form.register('designation')} />
        </FormField>
        <FormField label={t('Phone')} error={msg(e.phone?.message)}>
          <Input inputMode="tel" {...form.register('phone')} />
        </FormField>
        <FormField label={t('Join date')}>
          <DateField control={form.control} name="joinDate" max={todayIso()} />
        </FormField>
        <SwitchField control={form.control} name="isActive" label={t('Active')} />
      </FormGrid>
    </FormDialog>
  );
}
