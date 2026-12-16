import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { qk } from '@/api/queryKeys';
import type { NavMenuDto, PermissionDto } from '@/api/types';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { DataTable } from '@/shared/components/DataTable';
import { FormDialog } from '@/shared/components/FormDialog';
import { FormField, FormGrid, SwitchField } from '@/shared/components/FormField';
import { PageHeader } from '@/shared/components/PageHeader';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { Button } from '@/shared/components/ui/button';
import { Input, Select } from '@/shared/components/ui/input';
import { Badge, Checkbox } from '@/shared/components/ui/misc';
import { applyServerErrors } from '@/shared/lib/formErrors';
import { MENU_ICONS, menuIcon, menuRoute } from '@/shared/lib/navMenu';
import { blankToNull } from '@/shared/lib/validation';
import { adminApi, type NavMenuInput } from '../api';
import { ActiveBadge } from '../components/ActiveBadge';
import { AdminNav } from '../components/AdminNav';
import { useAdminMutation, useNavMenus, usePermissions } from '../hooks';
import { navMenuSchema, type NavMenuForm } from '../schemas';

type Row = NavMenuDto & { depth: number };
type ActionKey = 'viewPermissions' | 'addPermissions' | 'editPermissions' | 'deletePermissions';
const ACTIONS: { key: ActionKey; label: string }[] = [
  { key: 'viewPermissions', label: 'View' },
  { key: 'addPermissions', label: 'Add' },
  { key: 'editPermissions', label: 'Edit' },
  { key: 'deletePermissions', label: 'Delete' },
];

/** The menu as a tree in display order (sort order, then title), each row with its depth. */
function treeRows(menus: NavMenuDto[]): Row[] {
  const byParent = new Map<number | null, NavMenuDto[]>();
  for (const m of menus) byParent.set(m.parentId, [...(byParent.get(m.parentId) ?? []), m]);
  const ids = new Set(menus.map((m) => m.navMenuId));
  const out: Row[] = [];
  const walk = (parentId: number | null, depth: number) => {
    const list = (byParent.get(parentId) ?? []).sort(
      (a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title),
    );
    for (const m of list) {
      out.push({ ...m, depth });
      walk(m.navMenuId, depth + 1);
    }
  };
  walk(null, 0);
  // entries whose parent is missing still show, at the top level
  for (const m of menus) if (m.parentId !== null && !ids.has(m.parentId)) out.push({ ...m, depth: 0 });
  return out;
}

/** A menu and everything below it: none of these can become its parent. */
function selfAndDescendants(menus: NavMenuDto[], id: number): Set<number> {
  const out = new Set([id]);
  for (let grew = true; grew;) {
    grew = false;
    for (const m of menus)
      if (m.parentId !== null && out.has(m.parentId) && !out.has(m.navMenuId)) {
        out.add(m.navMenuId);
        grew = true;
      }
  }
  return out;
}

/**
 * Navigation menu (role.manage): the screens of the sidebar and the settings tabs, and which permission codes a role needs
 * to view, add, edit or delete on each. Every user's sidebar is built from this tree, showing only what their role may view.
 */
export function Component() {
  const { t } = useTranslation();
  const list = useNavMenus();
  const [editing, setEditing] = useState<{ menu?: NavMenuDto; parentId?: number } | null>(null);
  const [deleting, setDeleting] = useState<NavMenuDto | null>(null);
  const remove = useAdminMutation((id: number) => adminApi.navMenus.remove(id), qk.navMenus);
  const rows = useMemo(() => (list.data ? treeRows(list.data) : undefined), [list.data]);

  return (
    <div>
      <PageHeader
        title={t('Administration')}
        description={t(
          'Screens in the sidebar and settings tabs. Each user sees only the active screens their role may view.',
        )}
        actions={
          <Button onClick={() => setEditing({})}>
            <Plus />
            {t('New menu')}
          </Button>
        }
      />
      <AdminNav />
      <DataTable<Row>
        data={rows}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => void list.refetch()}
        emptyTitle={t('No menus yet')}
        getRowId={(m) => String(m.navMenuId)}
        onRowClick={(m) => setEditing({ menu: m })}
        columns={[
          {
            header: t('Title'),
            accessorKey: 'title',
            enableSorting: false,
            cell: (c) => {
              const m = c.row.original;
              const Icon = menuIcon(m.icon);
              return (
                <span className="flex items-center gap-2" style={{ paddingInlineStart: `${m.depth * 1.5}rem` }}>
                  {m.depth === 0 && <Icon className="text-muted size-4 shrink-0" aria-hidden />}
                  <span className={m.depth === 0 ? 'font-medium' : undefined}>{t(m.title)}</span>
                </span>
              );
            },
          },
          {
            header: t('Key'),
            accessorKey: 'key',
            enableSorting: false,
            cell: (c) => <code className="text-xs">{c.row.original.key}</code>,
          },
          {
            header: t('Screen'),
            id: 'screen',
            enableSorting: false,
            cell: (c) => {
              const m = c.row.original;
              const to = menuRoute(m);
              if (to) return <code className="text-xs">{to}</code>;
              return (
                <span className="text-muted text-xs">
                  {list.data?.some((x) => x.parentId === m.navMenuId) ? t('Group') : t('No screen in this app')}
                </span>
              );
            },
          },
          {
            header: t('Access'),
            id: 'access',
            enableSorting: false,
            cell: (c) => (
              <span className="flex flex-wrap gap-1">
                {ACTIONS.filter((a) => c.row.original[a.key].length > 0).map((a) => (
                  <Badge key={a.key} title={c.row.original[a.key].join(', ')}>
                    {t(a.label)}
                  </Badge>
                ))}
              </span>
            ),
          },
          { header: t('Order'), accessorKey: 'sortOrder', enableSorting: false },
          {
            header: t('Status'),
            accessorKey: 'isActive',
            enableSorting: false,
            cell: (c) => <ActiveBadge active={c.row.original.isActive} />,
          },
          {
            id: 'actions',
            header: '',
            enableSorting: false,
            cell: (c) => (
              <span className="flex justify-end gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={t('Add a sub-menu to {{name}}', { name: c.row.original.title })}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    setEditing({ parentId: c.row.original.navMenuId });
                  }}
                >
                  <Plus />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={t('Delete {{name}}', { name: c.row.original.title })}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    setDeleting(c.row.original);
                  }}
                >
                  <Trash2 />
                </Button>
              </span>
            ),
          },
        ]}
      />
      {editing && (
        <NavMenuDialog
          menu={editing.menu}
          parentId={editing.parentId}
          menus={list.data ?? []}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t('Delete menu {{name}}?', { name: deleting?.title ?? '' })}
        description={t('It disappears from every user’s sidebar. Roles keep their permissions.')}
        confirmLabel={t('Delete')}
        danger
        onConfirm={async () => {
          try {
            await remove.mutateAsync(deleting!.navMenuId);
            notify.success(t('Menu deleted'));
          } catch (e) {
            showProblem(e);
            throw e;
          }
        }}
      />
    </div>
  );
}

function NavMenuDialog({
  menu,
  parentId,
  menus,
  onClose,
}: {
  menu?: NavMenuDto;
  parentId?: number;
  menus: NavMenuDto[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const perms = usePermissions();
  const save = useAdminMutation((body: NavMenuInput) => adminApi.navMenus.save(menu?.navMenuId, body), qk.navMenus);
  const siblings = menus.filter(
    (m) => m.parentId === (menu?.parentId ?? parentId ?? null) && m.navMenuId !== menu?.navMenuId,
  );
  const form = useForm<NavMenuForm>({
    resolver: zodResolver(navMenuSchema),
    defaultValues: {
      title: menu?.title ?? '',
      key: menu?.key ?? '',
      parentId: String(menu?.parentId ?? parentId ?? ''),
      route: menu?.route ?? '',
      icon: menu?.icon ?? '',
      sortOrder: menu?.sortOrder ?? Math.max(0, ...siblings.map((m) => m.sortOrder)) + 10,
      isActive: menu?.isActive ?? true,
      viewPermissions: menu?.viewPermissions ?? [],
      addPermissions: menu?.addPermissions ?? [],
      editPermissions: menu?.editPermissions ?? [],
      deletePermissions: menu?.deletePermissions ?? [],
    },
  });
  const e = form.formState.errors;
  const msg = (m?: string) => (m ? t(m) : undefined);
  const blocked = useMemo(() => (menu ? selfAndDescendants(menus, menu.navMenuId) : new Set<number>()), [menu, menus]);
  const parents = treeRows(menus).filter((m) => !blocked.has(m.navMenuId));

  const submit = form.handleSubmit(async (v) => {
    try {
      await save.mutateAsync({
        title: v.title.trim(),
        key: v.key.trim(),
        parentId: v.parentId ? Number(v.parentId) : null,
        route: blankToNull(v.route),
        icon: blankToNull(v.icon),
        sortOrder: v.sortOrder,
        isActive: v.isActive,
        viewPermissions: v.viewPermissions,
        addPermissions: v.addPermissions,
        editPermissions: v.editPermissions,
        deletePermissions: v.deletePermissions,
      });
      notify.success(menu ? t('Menu saved') : t('Menu created'));
      onClose();
    } catch (err) {
      applyServerErrors(form, err);
    }
  });

  return (
    <FormDialog
      size="xl"
      title={menu ? t('Edit menu') : t('New menu')}
      pending={save.isPending}
      onSubmit={(ev) => void submit(ev)}
      onClose={onClose}
    >
      <FormGrid>
        <FormField label={t('Title')} error={msg(e.title?.message)}>
          <Input {...form.register('title')} />
        </FormField>
        <FormField
          label={t('Key')}
          hint={t('Stable id, for example inventory or settings.taxes. Built-in screens are found by key.')}
          error={msg(e.key?.message)}
        >
          <Input {...form.register('key')} autoCapitalize="none" spellCheck={false} />
        </FormField>
        <FormField label={t('Parent')}>
          <Select {...form.register('parentId')}>
            <option value="">{t('Top level')}</option>
            {parents.map((m) => (
              <option key={m.navMenuId} value={m.navMenuId}>
                {'  '.repeat(m.depth) + t(m.title)}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField
          label={t('Route')}
          hint={t('Used for screens this app does not know by key. Leave empty for a group.')}
          error={msg(e.route?.message)}
        >
          <Input {...form.register('route')} placeholder="/reports" spellCheck={false} />
        </FormField>
        <FormField label={t('Icon')}>
          <Select {...form.register('icon')}>
            <option value="">{t('None')}</option>
            {Object.keys(MENU_ICONS).map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label={t('Sort order')} error={msg(e.sortOrder?.message)}>
          <Input type="number" min={0} step={10} {...form.register('sortOrder', { valueAsNumber: true })} />
        </FormField>
        <SwitchField
          control={form.control}
          name="isActive"
          label={t('Active')}
          hint={t('Inactive menus are hidden from every user.')}
        />
      </FormGrid>
      <PermissionGrid
        perms={perms.data ?? []}
        loading={perms.isLoading}
        value={form.watch()}
        onChange={(key, codes) => form.setValue(key, codes, { shouldDirty: true })}
      />
    </FormDialog>
  );
}

/** Permission codes (rows) by action (columns): a role needs every ticked code of a column for that action on the screen. */
function PermissionGrid({
  perms,
  loading,
  value,
  onChange,
}: {
  perms: PermissionDto[];
  loading: boolean;
  value: Record<ActionKey, string[]>;
  onChange: (key: ActionKey, codes: string[]) => void;
}) {
  const { t } = useTranslation();
  const groups = useMemo(() => {
    const out = new Map<string, PermissionDto[]>();
    for (const p of perms) {
      const g = p.code.split('.')[0] ?? '';
      out.set(g, [...(out.get(g) ?? []), p]);
    }
    return [...out];
  }, [perms]);

  return (
    <fieldset className="mt-5">
      <legend className="text-sm font-medium">{t('Permissions needed')}</legend>
      <p className="text-muted mb-2 text-xs">
        {t(
          'Leave a column empty when the screen has no such action. With no view permission, the menu shows only when one of its sub-menus does.',
        )}
      </p>
      {loading ? (
        <p className="text-muted text-sm">{t('Loading')}</p>
      ) : (
        <div className="border-border max-h-80 overflow-y-auto rounded-[6px] border">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white">
              <tr className="border-border border-b">
                <th scope="col" className="p-2 text-start font-medium">
                  {t('Permission')}
                </th>
                {ACTIONS.map((a) => (
                  <th key={a.key} scope="col" className="w-20 p-2 text-center font-medium">
                    {t(a.label)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groups.map(([group, items]) => (
                <Fragment key={group}>
                  {items.map((p) => (
                    <tr key={p.code} className="border-border border-b last:border-0">
                      <th scope="row" className="p-2 text-start font-normal">
                        {t(p.description ?? p.code)}
                        <span className="text-muted block text-xs">{p.code}</span>
                      </th>
                      {ACTIONS.map((a) => (
                        <td key={a.key} className="p-2 text-center">
                          <Checkbox
                            aria-label={t('{{action}}: {{permission}}', {
                              action: t(a.label),
                              permission: p.description ?? p.code,
                            })}
                            checked={value[a.key].includes(p.code)}
                            onCheckedChange={(on) =>
                              onChange(
                                a.key,
                                on === true ? [...value[a.key], p.code] : value[a.key].filter((c) => c !== p.code),
                              )
                            }
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </fieldset>
  );
}
