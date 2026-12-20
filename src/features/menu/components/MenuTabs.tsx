import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { cn } from '@/shared/lib/cn';

/** Sub-navigation of the menu screens: items and categories, and add-on groups. */
export function MenuTabs() {
  const { t } = useTranslation();
  const tabs = [
    { to: '/menu', label: t('Items and categories'), end: true },
    { to: '/menu/add-ons', label: t('Add-on groups'), end: false },
  ];
  return (
    <nav aria-label={t('Menu sections')} className="border-border mb-4 flex gap-1 overflow-x-auto border-b">
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          className={({ isActive }) =>
            cn(
              '-mb-px inline-flex h-11 shrink-0 items-center border-b-2 px-4 text-sm font-medium',
              isActive ? 'border-primary text-primary' : 'text-muted hover:text-ink border-transparent',
            )
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}
