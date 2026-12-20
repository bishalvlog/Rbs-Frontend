import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { MenuCategoryDto, MenuItemDto } from '@/api/types';
import { Combobox, type ComboboxOption } from '@/shared/components/Combobox';
import { Money } from '@/shared/components/Money';
import { VegMark } from '@/shared/components/VegMark';
import { groupsOf } from '../modifiers';

/**
 * The whole menu in one searchable dropdown, grouped by category: type part of a name or code, arrow to the item and
 * press Enter (or tap it). An exact code is highlighted first, so a scanned or typed code plus Enter adds at once.
 */
export function MenuSearch({
  categories,
  onAdd,
  onUnavailable,
  onEnter,
  disabled,
}: {
  categories: readonly MenuCategoryDto[];
  onAdd: (item: MenuItemDto) => void;
  onUnavailable: (item: MenuItemDto) => void;
  /** Enter when nothing in the list matches (an unknown code). */
  onEnter: (text: string) => boolean | void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const options = useMemo<ComboboxOption<MenuItemDto>[]>(
    () =>
      categories
        .filter((c) => c.isActive)
        .flatMap((c) =>
          c.items.map((item) => ({
            id: item.menuItemId,
            value: item,
            label: item.name,
            keywords: [item.code],
            group: c.name,
            disabled: !item.isAvailable,
          })),
        ),
    [categories],
  );

  return (
    <Combobox
      options={options}
      onSelect={onAdd}
      onDisabledSelect={onUnavailable}
      onEnter={onEnter}
      shortcut
      disabled={disabled}
      label={t('Search menu or type an item code')}
      renderOption={(o) => {
        const item = o.value;
        return (
          <>
            <VegMark veg={item.isVeg} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">
                {item.name}
                <span className="sr-only">, {item.isVeg ? t('Vegetarian') : t('Non-vegetarian')}</span>
                {!item.isAvailable && (
                  <span className="bg-danger ms-2 rounded px-1 text-xs font-bold text-white">
                    86<span className="sr-only">, {t('not available')}</span>
                  </span>
                )}
              </span>
              <span className="text-muted block truncate text-xs">
                #{item.code} · {o.group}
                {groupsOf(item).length > 0 && ` · ${t('Add-ons')}`}
              </span>
            </span>
            <Money value={item.price} className="shrink-0 font-semibold" />
          </>
        );
      }}
    />
  );
}
