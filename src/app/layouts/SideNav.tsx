import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { Tooltip } from '@/shared/components/ui/misc';
import { cn } from '@/shared/lib/cn';
import { NAV_SECTIONS } from '@/features/settings';
import { isNavActive, navLabel, useNav } from '../navigation';

/**
 * The full navigation for the user's permissions in the saved layout's order, names and sections (dark sidebar, the
 * phone drawer and the POS "More" drawer).
 */
export function SideNav({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const items = useNav();
  return (
    <nav aria-label={t('Main')} className="scrollbar-dark min-h-0 flex-1 overflow-y-auto">
      {NAV_SECTIONS.map((section) => {
        const list = items.filter((i) => i.section === section);
        if (!list.length) return null;
        return (
          <div key={section} className="mb-3">
            {!collapsed && (
              <div className="text-sidebar-muted px-3 pb-1 text-xs font-semibold tracking-wide uppercase">
                {t(section)}
              </div>
            )}
            <ul className="space-y-0.5">
              {list.map((item) => {
                // a plain Link with our own active state: the prefix keeps the section lit on its sub-pages (PM-5)
                const active = isNavActive(item, pathname);
                const label = navLabel(item, t);
                const link = (
                  <Link
                    to={item.to}
                    onClick={onNavigate}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'text-sidebar-ink flex min-h-11 items-center gap-3 rounded-[10px] px-3 text-sm hover:bg-white/6',
                      active && 'bg-accent text-accent-ink hover:bg-accent font-semibold',
                      collapsed && 'justify-center px-0',
                    )}
                  >
                    <item.icon className="size-5 shrink-0" aria-hidden />
                    {collapsed ? <span className="sr-only">{label}</span> : label}
                  </Link>
                );
                return <li key={item.id}>{collapsed ? <Tooltip content={label}>{link}</Tooltip> : link}</li>;
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
