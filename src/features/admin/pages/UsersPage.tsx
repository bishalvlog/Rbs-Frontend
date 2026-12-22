import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { KeyRound, LogOut, MoreHorizontal, Plus, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { fieldErrors, isProblem } from '@/api/problem';
import { qk } from '@/api/queryKeys';
import type { UserDto } from '@/api/types';
import { authApi } from '@/features/auth';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { DataTable } from '@/shared/components/DataTable';
import { FormDialog } from '@/shared/components/FormDialog';
import { FormField, FormGrid, SwitchField } from '@/shared/components/FormField';
import { PageHeader } from '@/shared/components/PageHeader';
import { ProfilePhotoPicker } from '@/shared/components/ProfilePhotoPicker';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Avatar } from '@/shared/components/ui/display';
import { Input, Select } from '@/shared/components/ui/input';
import {
  Badge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/components/ui/misc';
import { localDateTime, localIsoDate, localTime } from '@/shared/lib/dates';
import { applyServerErrors } from '@/shared/lib/formErrors';
import { blankToNull, pinSchema, strongPassword } from '@/shared/lib/validation';
import { useAuthStore } from '@/stores/authStore';
import { adminApi, type CreateUserInput, type UpdateUserInput } from '../api';
import { useAdminMutation, useRoles, useStaff, useUsers } from '../hooks';
import { createUserSchema, updateUserSchema, type CreateUserForm, type UpdateUserForm } from '../schemas';

type Action = { kind: 'edit' | 'password' | 'pin' | 'signout'; user: UserDto };

/** Users (FR-AUTH-01, 03, 06): create, edit role and status, reset password, set PIN, sign out of every device. */
export function Component() {
  const { t } = useTranslation();
  const list = useUsers();
  const me = useAuthStore((s) => s.user?.userId);
  const [creating, setCreating] = useState(false);
  const [action, setAction] = useState<Action | null>(null);
  const signOut = useAdminMutation((id: number) => adminApi.users.signOutEverywhere(id));
  return (
    <div>
      <PageHeader
        title={t('Users')}
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus />
            {t('New user')}
          </Button>
        }
      />
      <DataTable<UserDto>
        data={list.data}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => void list.refetch()}
        emptyTitle={t('No users')}
        csvName="users"
        onRowClick={(u) => setAction({ kind: 'edit', user: u })}
        columns={[
          {
            header: t('Name'),
            accessorKey: 'displayName',
            cell: (c) => (
              <span className="flex items-center gap-3 whitespace-nowrap">
                <Avatar name={c.row.original.displayName} src={c.row.original.photoUrl} className="size-9 text-xs" />
                <span>
                  <span className="block font-semibold">{c.row.original.displayName}</span>
                  <span className="text-muted block text-xs">{c.row.original.username}</span>
                </span>
              </span>
            ),
          },
          { header: t('Role'), accessorKey: 'role' },
          {
            header: t('Email'),
            accessorKey: 'email',
            cell: (c) => (
              <span className="block max-w-40 truncate" title={c.row.original.email ?? undefined}>
                {c.row.original.email}
              </span>
            ),
          },
          {
            header: t('Last sign-in'),
            accessorKey: 'lastLoginAt',
            cell: (c) => {
              const at = c.row.original.lastLoginAt;
              return at ? (
                <span className="whitespace-nowrap">
                  <span className="block">{localIsoDate(at)}</span>
                  <span className="text-muted block text-xs">{localTime(at)}</span>
                </span>
              ) : (
                '—'
              );
            },
          },
          {
            header: t('Status'),
            accessorKey: 'isActive',
            cell: (c) => {
              const u = c.row.original;
              const locked = u.lockoutEnd && new Date(u.lockoutEnd) > new Date();
              return (
                <span className="flex items-center gap-1 whitespace-nowrap">
                  <Badge tone={u.isActive ? 'success' : 'neutral'}>{u.isActive ? t('Active') : t('Inactive')}</Badge>
                  {locked && (
                    <Badge tone="danger">{t('Locked until {{time}}', { time: localDateTime(u.lockoutEnd!) })}</Badge>
                  )}
                  {u.hasPin && <Badge tone="info">{t('PIN')}</Badge>}
                </span>
              );
            },
          },
          {
            id: 'actions',
            header: '',
            enableSorting: false,
            cell: (c) => (
              <div onClick={(ev) => ev.stopPropagation()}>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={t('Actions for {{name}}', { name: c.row.original.username })}
                    >
                      <MoreHorizontal />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => setAction({ kind: 'password', user: c.row.original })}>
                      <KeyRound className="size-4" />
                      {t('Reset password')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setAction({ kind: 'pin', user: c.row.original })}>
                      <ShieldCheck className="size-4" />
                      {t('Set PIN')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setAction({ kind: 'signout', user: c.row.original })}>
                      <LogOut className="size-4" />
                      {t('Sign out everywhere')}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ),
          },
        ]}
      />
      {creating && <CreateUserDialog onClose={() => setCreating(false)} />}
      {action?.kind === 'edit' && (
        <EditUserDialog user={action.user} isSelf={action.user.userId === me} onClose={() => setAction(null)} />
      )}
      {action?.kind === 'password' && (
        <SecretDialog user={action.user} kind="password" onClose={() => setAction(null)} />
      )}
      {action?.kind === 'pin' && <SecretDialog user={action.user} kind="pin" onClose={() => setAction(null)} />}
      <ConfirmDialog
        open={action?.kind === 'signout'}
        onOpenChange={(o) => !o && setAction(null)}
        title={t('Sign {{name}} out of every device?', { name: action?.user.username ?? '' })}
        description={t('All their sessions end now; open screens return to the sign-in page within a few minutes.')}
        confirmLabel={t('Sign out everywhere')}
        danger
        onConfirm={async () => {
          try {
            await signOut.mutateAsync(action!.user.userId);
            notify.success(t('Signed out everywhere'));
          } catch (e) {
            showProblem(e);
            throw e;
          }
        }}
      />
    </div>
  );
}

function useRoleAndStaffOptions() {
  const roles = useRoles();
  const staff = useStaff();
  return { roles: roles.data ?? [], staff: (staff.data ?? []).filter((s) => s.isActive) };
}

function CreateUserDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const { roles, staff } = useRoleAndStaffOptions();
  const save = useAdminMutation((body: CreateUserInput) => adminApi.users.create(body), qk.users, qk.staff);
  const form = useForm<CreateUserForm>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { username: '', email: '', roleId: 0, staffId: '', password: '', pin: '', confirm: '' },
  });
  const e = form.formState.errors;
  const msg = (m?: string) => (m ? t(m) : undefined);
  const submit = form.handleSubmit(async (v) => {
    try {
      await save.mutateAsync({
        username: v.username.trim(),
        email: blankToNull(v.email),
        roleId: v.roleId,
        staffId: v.staffId ? Number(v.staffId) : null,
        password: v.password,
        pin: blankToNull(v.pin),
      });
      notify.success(t('User created. They must change the password at first sign-in.'));
      onClose();
    } catch (err) {
      applyServerErrors(form, err);
    }
  });
  return (
    <FormDialog title={t('New user')} pending={save.isPending} onSubmit={(ev) => void submit(ev)} onClose={onClose}>
      <FormGrid>
        <FormField label={t('Username')} error={msg(e.username?.message)}>
          <Input autoComplete="off" {...form.register('username')} />
        </FormField>
        <FormField label={t('Email')} error={msg(e.email?.message)}>
          <Input type="email" {...form.register('email')} />
        </FormField>
        <FormField label={t('Role')} error={msg(e.roleId?.message)}>
          <Select {...form.register('roleId', { valueAsNumber: true })}>
            <option value={0}>{t('Choose…')}</option>
            {roles.map((r) => (
              <option key={r.roleId} value={r.roleId}>
                {t(r.name)}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label={t('Staff member')} hint={t('Links the login to a person for reports')}>
          <Select {...form.register('staffId')}>
            <option value="">{t('None')}</option>
            {staff
              .filter((s) => !s.userId)
              .map((s) => (
                <option key={s.staffId} value={s.staffId}>
                  {s.fullName}
                </option>
              ))}
          </Select>
        </FormField>
        <FormField
          label={t('Temporary password')}
          hint={t('8+ characters with upper case, lower case and a digit')}
          error={msg(e.password?.message)}
        >
          <Input type="password" autoComplete="new-password" {...form.register('password')} />
        </FormField>
        <FormField label={t('Confirm password')} error={msg(e.confirm?.message)}>
          <Input type="password" autoComplete="new-password" {...form.register('confirm')} />
        </FormField>
        <FormField
          label={t('PIN (optional)')}
          hint={t('4 to 6 digits for quick switching and approvals')}
          error={msg(e.pin?.message)}
        >
          <Input type="password" inputMode="numeric" maxLength={6} autoComplete="off" {...form.register('pin')} />
        </FormField>
      </FormGrid>
    </FormDialog>
  );
}

function EditUserDialog({ user, isSelf, onClose }: { user: UserDto; isSelf: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const { roles, staff } = useRoleAndStaffOptions();
  const save = useAdminMutation(
    (body: UpdateUserInput) => adminApi.users.update(user.userId, body),
    qk.users,
    qk.staff,
  );
  const form = useForm<UpdateUserForm>({
    resolver: zodResolver(updateUserSchema),
    defaultValues: {
      email: user.email ?? '',
      roleId: user.roleId,
      staffId: user.staffId ? String(user.staffId) : '',
      isActive: user.isActive,
    },
  });
  const e = form.formState.errors;
  const msg = (m?: string) => (m ? t(m) : undefined);
  const qc = useQueryClient();
  const [photoUrl, setPhotoUrl] = useState(user.photoUrl);
  // the picture is saved at once, apart from the form; the list and (for oneself) the top bar pick it up
  const afterPhoto = async (saved: UserDto) => {
    setPhotoUrl(saved.photoUrl);
    await qc.invalidateQueries({ queryKey: qk.users });
    if (isSelf) useAuthStore.getState().setUser(await authApi.me());
  };
  const submit = form.handleSubmit(async (v) => {
    try {
      await save.mutateAsync({
        email: blankToNull(v.email),
        roleId: v.roleId,
        staffId: v.staffId ? Number(v.staffId) : null,
        isActive: v.isActive,
      });
      notify.success(t('User saved'));
      onClose();
    } catch (err) {
      applyServerErrors(form, err);
    }
  });
  return (
    <FormDialog
      title={t('Edit {{name}}', { name: user.username })}
      pending={save.isPending}
      unchanged={!form.formState.isDirty}
      onSubmit={(ev) => void submit(ev)}
      onClose={onClose}
    >
      <ProfilePhotoPicker
        name={user.displayName}
        photoUrl={photoUrl}
        onUpload={async (file) => afterPhoto(await adminApi.users.setPhoto(user.userId, file))}
        onRemove={async () => afterPhoto(await adminApi.users.removePhoto(user.userId))}
      />
      <FormGrid>
        <FormField label={t('Email')} error={msg(e.email?.message)}>
          <Input type="email" {...form.register('email')} />
        </FormField>
        <FormField label={t('Role')} error={msg(e.roleId?.message)}>
          <Select disabled={isSelf} {...form.register('roleId', { valueAsNumber: true })}>
            {roles.map((r) => (
              <option key={r.roleId} value={r.roleId}>
                {t(r.name)}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label={t('Staff member')}>
          <Select {...form.register('staffId')}>
            <option value="">{t('None')}</option>
            {staff
              .filter((s) => !s.userId || s.userId === user.userId)
              .map((s) => (
                <option key={s.staffId} value={s.staffId}>
                  {s.fullName}
                </option>
              ))}
          </Select>
        </FormField>
        {!isSelf && (
          <SwitchField
            control={form.control}
            name="isActive"
            label={t('Active')}
            hint={t('Inactive users cannot sign in')}
          />
        )}
      </FormGrid>
      {isSelf && (
        <p className="text-muted mt-3 text-sm">{t('You cannot change your own role or deactivate yourself.')}</p>
      )}
    </FormDialog>
  );
}

function SecretDialog({ user, kind, onClose }: { user: UserDto; kind: 'password' | 'pin'; onClose: () => void }) {
  const { t } = useTranslation();
  const schema = z
    .object({ value: kind === 'password' ? strongPassword : pinSchema, confirm: z.string() })
    .refine((v) => v.value === v.confirm, {
      path: ['confirm'],
      message: kind === 'password' ? 'Passwords do not match' : 'PINs do not match',
    });
  const form = useForm<{ value: string; confirm: string }>({
    resolver: zodResolver(schema),
    defaultValues: { value: '', confirm: '' },
  });
  const save = useAdminMutation(
    (value: string) =>
      kind === 'password'
        ? adminApi.users.resetPassword(user.userId, value)
        : adminApi.users.setPin(user.userId, value),
    qk.users,
  );
  const e = form.formState.errors;
  const msg = (m?: string) => (m ? t(m) : undefined);
  const submit = form.handleSubmit(async (v) => {
    try {
      await save.mutateAsync(v.value);
      notify.success(kind === 'password' ? t('Password reset. They must change it at next sign-in.') : t('PIN set'));
      onClose();
    } catch (err) {
      const first = isProblem(err) && err.status === 400 ? Object.values(fieldErrors(err))[0] : undefined;
      if (first) form.setError('value', { message: first });
      else showProblem(err);
    }
  });
  const isPin = kind === 'pin';
  return (
    <FormDialog
      size="md"
      title={
        isPin
          ? t('Set PIN for {{name}}', { name: user.username })
          : t('Reset password for {{name}}', { name: user.username })
      }
      pending={save.isPending}
      onSubmit={(ev) => void submit(ev)}
      onClose={onClose}
    >
      <div className="space-y-4">
        <FormField label={isPin ? t('New PIN') : t('Temporary password')} error={msg(e.value?.message)}>
          <Input
            type="password"
            inputMode={isPin ? 'numeric' : undefined}
            maxLength={isPin ? 6 : 100}
            autoComplete="new-password"
            {...form.register('value')}
          />
        </FormField>
        <FormField label={t('Confirm')} error={msg(e.confirm?.message)}>
          <Input
            type="password"
            inputMode={isPin ? 'numeric' : undefined}
            maxLength={isPin ? 6 : 100}
            autoComplete="new-password"
            {...form.register('confirm')}
          />
        </FormField>
      </div>
    </FormDialog>
  );
}
