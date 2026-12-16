import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Plus } from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { qk } from '@/api/queryKeys';
import type { RoleDto } from '@/api/types';
import { FormDialog } from '@/shared/components/FormDialog';
import { FormField } from '@/shared/components/FormField';
import { PageHeader } from '@/shared/components/PageHeader';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { Card, Checkbox } from '@/shared/components/ui/misc';
import { adminApi, type RoleInput } from '../api';
import { useAdminMutation, usePermissions, useRoles } from '../hooks';
import { roleSchema, type RoleForm } from '../schemas';

const GROUPS: Record<string, string> = {
  table: 'Floor',
  reservation: 'Floor',
  menu: 'Menu',
  order: 'Orders and kitchen',
  kot: 'Orders and kitchen',
  bill: 'Billing',
  discount: 'Billing',
  payment: 'Billing',
  shift: 'Billing',
  customer: 'Customers',
  stock: 'Inventory',
  purchase: 'Inventory',
  report: 'Reports',
  staff: 'Administration',
  settings: 'Administration',
  user: 'Administration',
  audit: 'Administration',
  outlet: 'Administration',
};

/**
 * Roles and permissions (FR-AUTH-02): a matrix of permissions (rows) by roles (columns).
 * Ticks are kept locally until "Save changes", then each changed role is saved.
 */
export function Component() {
  const { t } = useTranslation();
  const roles = useRoles();
  const perms = usePermissions();
  const [draft, setDraft] = useState<Record<number, string[]>>({});
  const [editing, setEditing] = useState<{ role?: RoleDto } | null>(null);
  const save = useAdminMutation(
    (r: { id: number; body: RoleInput }) => adminApi.roles.save(r.id, r.body),
    qk.roles,
    qk.me,
  );

  const [seen, setSeen] = useState(roles.data);
  if (roles.data !== seen) {
    setSeen(roles.data);
    if (roles.data) setDraft(Object.fromEntries(roles.data.map((r) => [r.roleId, [...r.permissions]])));
  }

  const permList = perms.data;
  const groups = useMemo(() => {
    const out = new Map<string, NonNullable<typeof permList>>();
    for (const p of permList ?? []) {
      const g = GROUPS[p.code.split('.')[0] ?? ''] ?? 'Other';
      out.set(g, [...(out.get(g) ?? []), p]);
    }
    return [...out];
  }, [permList]);

  const dirty = (roles.data ?? []).filter((r) => {
    const d = draft[r.roleId];
    return d && (d.length !== r.permissions.length || d.some((p) => !r.permissions.includes(p)));
  });

  const toggle = (roleId: number, code: string, on: boolean) =>
    setDraft((d) => ({
      ...d,
      [roleId]: on ? [...(d[roleId] ?? []), code] : (d[roleId] ?? []).filter((x) => x !== code),
    }));

  const saveAll = async () => {
    for (const r of dirty) {
      try {
        await save.mutateAsync({
          id: r.roleId,
          body: { name: r.name, description: r.description ?? null, permissions: draft[r.roleId] ?? [] },
        });
      } catch (e) {
        showProblem(e);
        return;
      }
    }
    notify.success(t('Permissions saved. They apply at each user’s next request.'));
  };

  if (roles.isLoading || perms.isLoading) return <LoadingState />;
  if (roles.error || perms.error)
    return <ErrorState problem={roles.error ?? perms.error} onRetry={() => void roles.refetch()} />;
  const list = roles.data ?? [];

  return (
    <div>
      <PageHeader
        title={t('Roles & permissions')}
        actions={
          <Button onClick={() => setEditing({})}>
            <Plus />
            {t('New role')}
          </Button>
        }
      />
      <Card className="overflow-x-auto p-0">
        <table className="w-full text-sm">
          <caption className="sr-only">{t('Permissions by role')}</caption>
          <thead className="sticky top-0 bg-white">
            <tr className="border-border border-b">
              <th scope="col" className="p-3 text-start font-medium">
                {t('Permission')}
              </th>
              {list.map((r) => (
                <th key={r.roleId} scope="col" className="min-w-28 p-3 text-center font-medium">
                  <span className="block">{t(r.name)}</span>
                  <span className="text-muted block text-xs font-normal">{t('{{n}} users', { n: r.userCount })}</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={t('Edit {{name}}', { name: r.name })}
                    onClick={() => setEditing({ role: r })}
                  >
                    <Pencil />
                  </Button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map(([group, items]) => (
              <Fragment key={group}>
                <tr className="bg-canvas">
                  <th
                    colSpan={list.length + 1}
                    scope="colgroup"
                    className="text-muted p-2 text-start text-xs font-semibold tracking-wide uppercase"
                  >
                    {t(group)}
                  </th>
                </tr>
                {items.map((p) => (
                  <tr key={p.code} className="border-border border-b">
                    <th scope="row" className="p-3 text-start font-normal">
                      {t(p.description ?? p.code)}
                      <span className="text-muted block text-xs">{p.code}</span>
                    </th>
                    {list.map((r) => (
                      <td key={r.roleId} className="p-3 text-center">
                        <Checkbox
                          aria-label={t('{{role}}: {{permission}}', {
                            role: r.name,
                            permission: p.description ?? p.code,
                          })}
                          checked={(draft[r.roleId] ?? []).includes(p.code)}
                          onCheckedChange={(v) => toggle(r.roleId, p.code, v === true)}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </Card>
      <div className="bg-canvas sticky bottom-0 mt-4 flex items-center justify-end gap-3 py-3">
        {dirty.length > 0 && (
          <span className="text-muted text-sm">{t('{{n}} roles changed', { n: dirty.length })}</span>
        )}
        <Button
          variant="secondary"
          disabled={!dirty.length}
          onClick={() =>
            roles.data && setDraft(Object.fromEntries(roles.data.map((r) => [r.roleId, [...r.permissions]])))
          }
        >
          {t('Discard changes')}
        </Button>
        <Button disabled={!dirty.length} loading={save.isPending} onClick={() => void saveAll()}>
          {t('Save changes')}
        </Button>
      </div>
      {editing && <RoleDialog role={editing.role} onClose={() => setEditing(null)} />}
    </div>
  );
}

function RoleDialog({ role, onClose }: { role?: RoleDto; onClose: () => void }) {
  const { t } = useTranslation();
  const save = useAdminMutation((body: RoleInput) => adminApi.roles.save(role?.roleId, body), qk.roles);
  const form = useForm<RoleForm>({
    resolver: zodResolver(roleSchema),
    defaultValues: {
      name: role?.name ?? '',
      description: role?.description ?? '',
      permissions: role?.permissions ?? [],
    },
  });
  const e = form.formState.errors;
  const submit = form.handleSubmit(async (v) => {
    try {
      await save.mutateAsync({
        name: v.name.trim(),
        description: v.description.trim() || null,
        permissions: v.permissions,
      });
      notify.success(role ? t('Role saved') : t('Role created. Tick its permissions in the table.'));
      onClose();
    } catch (err) {
      showProblem(err);
    }
  });
  return (
    <FormDialog
      size="md"
      title={role ? t('Edit role') : t('New role')}
      pending={save.isPending}
      unchanged={!!role && !form.formState.isDirty}
      onSubmit={(ev) => void submit(ev)}
      onClose={onClose}
    >
      <div className="space-y-4">
        <FormField label={t('Name')} error={e.name?.message && t(e.name.message)}>
          <Input {...form.register('name')} />
        </FormField>
        <FormField label={t('Description')} error={e.description?.message && t(e.description.message)}>
          <Input {...form.register('description')} />
        </FormField>
      </div>
    </FormDialog>
  );
}
