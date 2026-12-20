import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';

/**
 * Veg / non-veg mark (green or red square with a dot, as on Nepali menus), used wherever a menu item is listed.
 * Decorative by default; pass `label` to have screen readers announce it.
 */
export function VegMark({ veg, label = false, className }: { veg: boolean; label?: boolean; className?: string }) {
  const { t } = useTranslation();
  const text = veg ? t('Vegetarian') : t('Non-vegetarian');
  return (
    <span
      className={cn(
        'grid size-3.5 shrink-0 place-items-center rounded-[2px] border-2',
        veg ? 'border-success' : 'border-danger',
        className,
      )}
      title={text}
      role={label ? 'img' : undefined}
      aria-label={label ? text : undefined}
      aria-hidden={label ? undefined : true}
    >
      <span className={cn('size-1.5 rounded-full', veg ? 'bg-success' : 'bg-danger')} />
    </span>
  );
}
