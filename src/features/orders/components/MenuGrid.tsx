import { useTranslation } from 'react-i18next';
import type { MenuItemDto } from '@/api/types';
import { Money } from '@/shared/components/Money';
import { cn } from '@/shared/lib/cn';

/** Menu buttons; unavailable items are greyed with "86" and cannot be added (FR-MNU-02). */
export function MenuGrid({ items, onAdd, onLongPress }: { items: MenuItemDto[]; onAdd: (item: MenuItemDto) => void; onLongPress?: (item: MenuItemDto) => void }) {
  const { t } = useTranslation();
  if (items.length === 0) return <p className="p-6 text-center text-sm text-muted">{t('No items match.')}</p>;
  return (
    <ul className="grid grid-cols-2 gap-2 tablet:grid-cols-3 pos:grid-cols-4">
      {items.map((item) => (
        <li key={item.menuItemId}>
          <button
            type="button"
            disabled={!item.isAvailable}
            onClick={() => onAdd(item)}
            onContextMenu={(e) => {
              if (!onLongPress) return;
              e.preventDefault();
              onLongPress(item);
            }}
            className={cn(
              'relative flex min-h-24 w-full flex-col justify-between rounded-[8px] border border-border bg-white p-3 text-left shadow-xs transition hover:border-primary active:scale-[0.98]',
              !item.isAvailable && 'cursor-not-allowed bg-slate-100 opacity-60',
            )}
          >
            <span className="flex items-start justify-between gap-2">
              <span className="font-medium leading-tight">{item.name}</span>
              <span
                className={cn('mt-1 size-3 shrink-0 rounded-[2px] border-2', item.isVeg ? 'border-emerald-600 bg-emerald-600/30' : 'border-red-700 bg-red-700/30')}
                title={item.isVeg ? t('Vegetarian') : t('Non-vegetarian')}
                aria-hidden
              />
            </span>
            <span className="flex items-end justify-between text-sm">
              <span className="text-xs text-muted">#{item.code}</span>
              <Money value={item.price} className="font-semibold" />
            </span>
            {!item.isAvailable && (
              <>
                <span className="absolute top-2 right-2 rounded bg-danger px-1.5 text-xs font-bold text-white" aria-hidden>
                  86
                </span>
                <span className="sr-only">, {t('not available')}</span>
              </>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}
