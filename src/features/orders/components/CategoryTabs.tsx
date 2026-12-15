import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';

export interface CategoryTab {
  id: string;
  name: string;
  count: number;
}

/** Category list: a column on desktop and landscape tablets, a scrolling row on phones. */
export function CategoryTabs({ tabs, value, onChange }: { tabs: CategoryTab[]; value: string; onChange: (id: string) => void }) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t('Menu categories')} className="flex gap-2 overflow-x-auto pb-1 pos:flex-col pos:overflow-visible">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange(tab.id)}
          aria-current={value === tab.id ? 'true' : undefined}
          className={cn(
            'flex min-h-11 shrink-0 items-center justify-between gap-3 rounded-[6px] px-3 text-left text-sm font-medium',
            value === tab.id ? 'bg-primary text-white' : 'bg-white text-ink hover:bg-primary-tint',
          )}
        >
          {tab.name}
          <span className={cn('text-xs', value === tab.id ? 'text-white/70' : 'text-muted')}>{tab.count}</span>
        </button>
      ))}
    </nav>
  );
}
