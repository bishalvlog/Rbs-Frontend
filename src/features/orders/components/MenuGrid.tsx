import { Clock, Minus, UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MenuItemDto } from '@/api/types';
import { Money } from '@/shared/components/Money';
import { VegMark } from '@/shared/components/VegMark';
import { cn } from '@/shared/lib/cn';
import { formatQty } from '@/shared/lib/money';

/**
 * Dish cards: photo (or a tinted placeholder), veg mark, name, price and prep minutes, with the quantity already on
 * this ticket. Unavailable items are greyed with "86" and cannot be added (FR-MNU-02).
 */
export function MenuGrid({
  items,
  onAdd,
  onLongPress,
  inCart,
  unsent,
  onRemove,
}: {
  items: MenuItemDto[];
  onAdd: (item: MenuItemDto) => void;
  onLongPress?: (item: MenuItemDto) => void;
  /** Quantity of each menu item on the ticket (sent or not). */
  inCart?: ReadonlyMap<number, number>;
  /** Quantity of each item not yet sent to the kitchen: those cards get a minus button. */
  unsent?: ReadonlyMap<number, number>;
  /** Takes one off the item's newest unsent line. */
  onRemove?: (item: MenuItemDto) => void;
}) {
  const { t } = useTranslation();
  if (items.length === 0) return <p className="text-muted p-6 text-center text-sm">{t('No items match.')}</p>;
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-3.5">
      {items.map((item) => {
        const qty = inCart?.get(item.menuItemId) ?? 0;
        return (
          <li key={item.menuItemId} className="relative">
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
                'shadow-card hover:ring-accent rounded-card relative flex w-full flex-col gap-3 bg-white p-3.5 text-left transition hover:ring-2 active:scale-[0.98]',
                !item.isAvailable && 'cursor-not-allowed opacity-60 hover:ring-0',
              )}
            >
              <DishImage item={item} />
              {qty > 0 && (
                <span className="bg-dark absolute top-5 right-5 grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-xs font-bold text-white">
                  {formatQty(qty)}
                  <span className="sr-only"> {t('on the ticket')}</span>
                </span>
              )}
              <span className="flex items-start gap-2">
                <VegMark veg={item.isVeg} className="mt-1" />
                <span className="leading-tight font-semibold">{item.name}</span>
              </span>
              <span className="mt-auto flex items-end justify-between gap-2">
                <Money value={item.price} className="font-bold" />
                <span className="text-muted flex items-center gap-1 text-xs">
                  {item.prepMinutes ? (
                    <>
                      <Clock className="size-3.5" aria-hidden />
                      {t('{{n}} min', { n: item.prepMinutes })}
                    </>
                  ) : (
                    `#${item.code}`
                  )}
                </span>
              </span>
              {!item.isAvailable && (
                <>
                  <span
                    className="bg-danger absolute top-5 left-5 rounded-md px-1.5 text-xs font-bold text-white"
                    aria-hidden
                  >
                    86
                  </span>
                  <span className="sr-only">, {t('not available')}</span>
                </>
              )}
            </button>
            {onRemove && (unsent?.get(item.menuItemId) ?? 0) > 0 && (
              // a sibling of the card button (buttons cannot nest), over the photo's top-left corner
              <button
                type="button"
                onClick={() => onRemove(item)}
                className="text-ink shadow-card hover:bg-canvas absolute top-3 left-3 grid size-10 place-items-center rounded-full bg-white pointer-coarse:size-12"
                aria-label={t('Take one {{name}} off the ticket', { name: item.name })}
              >
                <Minus className="size-5" aria-hidden />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** The dish photo, or a tint (green for veg) with a plate icon when there is none or it fails to load. */
function DishImage({ item }: { item: MenuItemDto }) {
  const [failed, setFailed] = useState(false);
  // the menu stores a full https address (menu schema); anything else is not loaded
  const src = item.imageUrl?.startsWith('https://') ? item.imageUrl : null;
  return (
    <span
      className={cn(
        'rounded-input grid h-[92px] place-items-center overflow-hidden',
        item.isVeg ? 'bg-success-tint' : 'bg-primary-tint',
      )}
      aria-hidden
    >
      {src && !failed ? (
        <img src={src} alt="" loading="lazy" className="size-full object-cover" onError={() => setFailed(true)} />
      ) : (
        <UtensilsCrossed className={cn('size-8', item.isVeg ? 'text-success' : 'text-primary')} />
      )}
    </span>
  );
}
