import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';

export interface CategoryTab {
  id: string;
  name: string;
  count: number;
}

/** Category pills above the menu: they wrap on wide screens and scroll sideways on phones; the active one is dark. */
export function CategoryTabs({
  tabs,
  value,
  onChange,
}: {
  tabs: CategoryTab[];
  value: string;
  onChange: (id: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t('Menu categories')} className="tablet:flex-wrap flex gap-2 overflow-x-auto pb-1">
      {tabs.map((tab) => {
        const on = value === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            aria-current={on ? 'true' : undefined}
            className={cn(
              'flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors',
              on ? 'border-dark bg-dark text-white' : 'border-border text-ink hover:bg-surface-muted bg-white',
            )}
          >
            {tab.name}
            <span className={cn('text-xs font-medium', on ? 'text-sidebar-ink' : 'text-muted')}>{` ${tab.count}`}</span>
          </button>
        );
      })}
    </nav>
  );
}
