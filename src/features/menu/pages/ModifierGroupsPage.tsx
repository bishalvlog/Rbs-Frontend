import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { Money } from '@/shared/components/Money';
import { PageHeader } from '@/shared/components/PageHeader';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { Button } from '@/shared/components/ui/button';
import { Badge, Card } from '@/shared/components/ui/misc';
import type { ModifierGroupAdminDto } from '../api';
import { MenuTabs } from '../components/MenuTabs';
import { ModifierGroupDialog } from '../components/ModifierGroupDialog';
import { useDeleteModifierGroup, useModifierGroups } from '../hooks';

/** Add-on groups (modifiers) such as "Extra cheese" or "Crust": attached to menu items in the item dialog. */
export function Component() {
  const { t } = useTranslation();
  const groups = useModifierGroups();
  const remove = useDeleteModifierGroup();
  const [editing, setEditing] = useState<{ group?: ModifierGroupAdminDto } | null>(null);
  const [deleting, setDeleting] = useState<ModifierGroupAdminDto | null>(null);

  const rule = (g: ModifierGroupAdminDto) =>
    g.minSelect === 0
      ? t('Optional, up to {{n}}', { n: g.maxSelect })
      : g.minSelect === g.maxSelect
        ? t('Required, exactly {{n}}', { n: g.maxSelect })
        : t('Required, {{min}} to {{max}}', { min: g.minSelect, max: g.maxSelect });

  const list = [...(groups.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));

  return (
    <div>
      <PageHeader
        title={t('Menu')}
        description={t('Add-on groups let guests customise an item, e.g. extra cheese or a choice of crust.')}
        actions={
          <Button onClick={() => setEditing({})}>
            <Plus />
            {t('New add-on group')}
          </Button>
        }
      />
      <MenuTabs />
      {groups.isLoading ? (
        <LoadingState />
      ) : groups.error ? (
        <ErrorState problem={groups.error} onRetry={() => void groups.refetch()} />
      ) : list.length === 0 ? (
        <Card>
          <EmptyState
            title={t('No add-on groups yet')}
            action={
              <Button onClick={() => setEditing({})}>
                <Plus />
                {t('New add-on group')}
              </Button>
            }
          />
        </Card>
      ) : (
        <Card className="p-0">
          <ul className="divide-border divide-y">
            {list.map((g) => (
              <li key={g.modifierGroupId} className="flex flex-wrap items-start gap-3 p-3">
                <div className="min-w-48 flex-1">
                  <h2 className="font-medium">
                    {g.name}
                    {!g.isActive && <Badge className="ms-2">{t('Hidden')}</Badge>}
                  </h2>
                  <p className="text-muted text-xs">{rule(g)}</p>
                  <ul className="mt-1 flex flex-wrap gap-1 text-xs" aria-label={t('Options')}>
                    {[...g.options]
                      .sort((a, b) => a.sortOrder - b.sortOrder)
                      .map((o) => (
                        <li
                          key={o.modifierId}
                          className={
                            o.isActive
                              ? 'bg-canvas rounded-full px-2 py-0.5'
                              : 'text-muted rounded-full px-2 py-0.5 line-through'
                          }
                        >
                          {o.name} <Money value={o.price} signed={o.price > 0} />
                        </li>
                      ))}
                  </ul>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={t('Edit {{name}}', { name: g.name })}
                  onClick={() => setEditing({ group: g })}
                >
                  <Pencil />
                </Button>
                <Button
                  size="icon"
                  variant="danger-outline"
                  aria-label={t('Delete {{name}}', { name: g.name })}
                  onClick={() => setDeleting(g)}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {editing && (
        <ModifierGroupDialog group={editing.group} nextSortOrder={list.length} onClose={() => setEditing(null)} />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t('Delete add-on group {{name}}?', { name: deleting?.name })}
        description={t('Items lose this group. Add-ons already ordered stay on past orders and bills.')}
        confirmLabel={t('Delete')}
        danger
        onConfirm={async () => {
          try {
            await remove.mutateAsync(deleting!.modifierGroupId);
            notify.success(t('Add-on group deleted'));
          } catch (err) {
            showProblem(err);
            throw err;
          }
        }}
      />
    </div>
  );
}
