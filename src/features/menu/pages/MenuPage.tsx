import { ArrowDown, ArrowUp, ChefHat, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import type { MenuCategoryDto, MenuItemDto } from '@/api/types';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { Money } from '@/shared/components/Money';
import { VegMark } from '@/shared/components/VegMark';
import { PageHeader } from '@/shared/components/PageHeader';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { SearchBox } from '@/shared/components/SearchBox';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { Button } from '@/shared/components/ui/button';
import { Badge, Card, Switch } from '@/shared/components/ui/misc';
import { cn } from '@/shared/lib/cn';
import { CategoryDialog } from '../components/CategoryDialog';
import { MenuItemDialog } from '../components/MenuItemDialog';
import { MenuTabs } from '../components/MenuTabs';
import {
  moveId,
  useDeleteCategory,
  useDeleteItem,
  useMenuAdmin,
  useReorderCategories,
  useReorderItems,
  useSetAvailability,
} from '../hooks';

/**
 * Menu management (FR-MNU-01 to 03): categories on the left, items on the right. Ordering uses up and down buttons,
 * which work with keyboard, touch and screen readers alike.
 */
export function Component() {
  const { t } = useTranslation();
  const menu = useMenuAdmin();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [categoryDialog, setCategoryDialog] = useState<{ category?: MenuCategoryDto } | null>(null);
  const [itemDialog, setItemDialog] = useState<{ item?: MenuItemDto } | null>(null);
  const [deleting, setDeleting] = useState<
    { kind: 'category'; value: MenuCategoryDto } | { kind: 'item'; value: MenuItemDto } | null
  >(null);
  const reorderCategories = useReorderCategories();
  const reorderItems = useReorderItems();
  const availability = useSetAvailability();
  const deleteCategory = useDeleteCategory();
  const deleteItem = useDeleteItem();

  const categories = useMemo(() => menu.data ?? [], [menu.data]);
  const selectedId = Number(params.get('category')) || categories[0]?.categoryId;
  const selected = categories.find((c) => c.categoryId === selectedId);
  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return selected?.items ?? [];
    return categories
      .flatMap((c) => c.items)
      .filter((i) => i.name.toLowerCase().includes(q) || i.code.toLowerCase().includes(q));
  }, [categories, selected, search]);

  const run = async (p: Promise<unknown>, done?: string) => {
    try {
      await p;
      if (done) notify.success(done);
    } catch (e) {
      showProblem(e);
      throw e;
    }
  };

  const moveCategory = (id: number, dir: -1 | 1) => {
    const next = moveId(
      categories.map((c) => c.categoryId),
      id,
      dir,
    );
    if (next) void run(reorderCategories.mutateAsync(next)).catch(() => undefined);
  };
  const moveItem = (id: number, dir: -1 | 1) => {
    const next = moveId(
      (selected?.items ?? []).map((i) => i.menuItemId),
      id,
      dir,
    );
    if (next) void run(reorderItems.mutateAsync(next)).catch(() => undefined);
  };

  if (menu.isLoading) return <LoadingState />;
  if (menu.error) return <ErrorState problem={menu.error} onRetry={() => void menu.refetch()} />;

  return (
    <div>
      <PageHeader
        title={t('Menu')}
        actions={
          <>
            <Button variant="secondary" onClick={() => setCategoryDialog({})}>
              <Plus />
              {t('New category')}
            </Button>
            <Button disabled={!categories.length} onClick={() => setItemDialog({})}>
              <Plus />
              {t('New item')}
            </Button>
          </>
        }
      />
      <MenuTabs />
      <div className="tablet:grid-cols-[18rem_1fr] grid gap-4">
        <Card className="p-2">
          <h2 className="text-muted px-2 pt-2 pb-1 text-xs font-semibold tracking-wide uppercase">{t('Categories')}</h2>
          {!categories.length && <EmptyState title={t('No categories yet')} />}
          <ul className="space-y-1">
            {categories.map((c, i) => (
              <li
                key={c.categoryId}
                className={cn(
                  'rounded-input flex items-center gap-1',
                  c.categoryId === selectedId
                    ? 'bg-primary-tint text-primary-ink font-semibold'
                    : 'hover:bg-surface-muted',
                )}
              >
                <button
                  type="button"
                  className="min-h-11 flex-1 truncate px-2 text-start text-sm"
                  aria-current={c.categoryId === selectedId}
                  onClick={() => {
                    setSearch('');
                    setParams({ category: String(c.categoryId) });
                  }}
                >
                  {c.parentCategoryId ? '↳ ' : ''}
                  {c.name} <span className="text-muted">({c.items.length})</span>
                  {!c.isActive && <Badge className="ms-2">{t('Hidden')}</Badge>}
                </button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={t('Move {{name}} up', { name: c.name })}
                  disabled={i === 0}
                  onClick={() => moveCategory(c.categoryId, -1)}
                >
                  <ArrowUp />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={t('Move {{name}} down', { name: c.name })}
                  disabled={i === categories.length - 1}
                  onClick={() => moveCategory(c.categoryId, 1)}
                >
                  <ArrowDown />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={t('Edit {{name}}', { name: c.name })}
                  onClick={() => setCategoryDialog({ category: c })}
                >
                  <Pencil />
                </Button>
                <Button
                  size="icon"
                  variant="danger-outline"
                  aria-label={t('Delete {{name}}', { name: c.name })}
                  onClick={() => setDeleting({ kind: 'category', value: c })}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-0">
          <div className="border-divider flex flex-wrap items-center justify-between gap-2 border-b px-5 py-4">
            <h2 className="font-display text-lg font-semibold">
              {search ? t('Search results') : (selected?.name ?? '')}
            </h2>
            <SearchBox
              value={search}
              onChange={setSearch}
              placeholder={t('Search all items by name or code')}
              className="w-72"
            />
          </div>
          {!items.length ? (
            <EmptyState
              title={search ? t('No items match') : t('No items in this category')}
              action={
                !search && selected ? (
                  <Button onClick={() => setItemDialog({})}>
                    <Plus />
                    {t('New item')}
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <ul className="divide-divider divide-y">
              {items.map((item, i) => (
                <li
                  key={item.menuItemId}
                  className="hover:bg-surface-muted flex flex-wrap items-center gap-3 px-5 py-3"
                >
                  <VegMark veg={item.isVeg} />
                  <div className="min-w-48 flex-1">
                    <div className="font-medium">
                      {item.name} <span className="text-muted text-xs">{item.code}</span>
                    </div>
                    <div className="text-muted text-xs">
                      {item.kitchenStationCode}
                      {item.taxName && <> · {item.taxName}</>}
                      {!item.isServiceChargeable && <> · {t('No service charge')}</>}
                      {!!item.prepMinutes && <> · {t('{{min}} min', { min: item.prepMinutes })}</>}
                      {!!item.modifierGroups?.length && (
                        <>
                          {' '}
                          · {t('Add-ons')}: {item.modifierGroups.map((g) => g.name).join(', ')}
                        </>
                      )}
                    </div>
                  </div>
                  <Money value={item.price} className="w-28 text-end font-semibold" />
                  <label className="flex items-center gap-2 text-sm">
                    <Switch
                      checked={item.isAvailable}
                      aria-label={t('{{name}} available', { name: item.name })}
                      onCheckedChange={(v) =>
                        void run(
                          availability.mutateAsync({ id: item.menuItemId, isAvailable: v }),
                          v ? t('Back on the menu') : t('Marked unavailable (86)'),
                        ).catch(() => undefined)
                      }
                    />
                    {item.isAvailable ? t('Available') : t('86')}
                  </label>
                  <Button size="sm" variant="secondary" asChild>
                    <Link to={`/menu/items/${item.menuItemId}/recipe`}>
                      <ChefHat />
                      {item.hasRecipe ? t('Recipe') : t('Add recipe')}
                    </Link>
                  </Button>
                  {!search && (
                    <>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={t('Move {{name}} up', { name: item.name })}
                        disabled={i === 0}
                        onClick={() => moveItem(item.menuItemId, -1)}
                      >
                        <ArrowUp />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={t('Move {{name}} down', { name: item.name })}
                        disabled={i === items.length - 1}
                        onClick={() => moveItem(item.menuItemId, 1)}
                      >
                        <ArrowDown />
                      </Button>
                    </>
                  )}
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={t('Edit {{name}}', { name: item.name })}
                    onClick={() => setItemDialog({ item })}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    size="icon"
                    variant="danger-outline"
                    aria-label={t('Delete {{name}}', { name: item.name })}
                    onClick={() => setDeleting({ kind: 'item', value: item })}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {categoryDialog && (
        <CategoryDialog
          category={categoryDialog.category}
          categories={categories}
          onClose={() => setCategoryDialog(null)}
        />
      )}
      {itemDialog && (
        <MenuItemDialog
          item={itemDialog.item}
          categories={categories}
          defaultCategoryId={selected?.categoryId}
          onClose={() => setItemDialog(null)}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={deleting?.kind === 'category' ? t('Delete category?') : t('Delete menu item?')}
        description={
          deleting?.kind === 'item'
            ? t(
                'Items already ordered stay on past bills. To stop selling it for a while, mark it unavailable instead.',
              )
            : t('A category can only be deleted when it has no items or sub-categories.')
        }
        confirmLabel={t('Delete')}
        danger
        onConfirm={() =>
          deleting?.kind === 'category'
            ? run(deleteCategory.mutateAsync(deleting.value.categoryId), t('Category deleted'))
            : deleting
              ? run(deleteItem.mutateAsync(deleting.value.menuItemId), t('Menu item deleted'))
              : undefined
        }
      />
    </div>
  );
}
