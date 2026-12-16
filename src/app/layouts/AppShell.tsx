import { PanelLeftClose, PanelLeftOpen, UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet, useLocation, useNavigation } from 'react-router';
import { useMyMenu } from '@/features/auth';
import { OfflineBanner } from '@/shared/components/OfflineBanner';
import { Button } from '@/shared/components/ui/button';
import { Tooltip } from '@/shared/components/ui/misc';
import { cn } from '@/shared/lib/cn';
import { menuGroups, type MenuGroup } from '@/shared/lib/navMenu';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { navFor, type NavItem } from '../navigation';
import { useTablesHub } from '../useTablesHub';
import { TopBar } from './TopBar';
import { useGlobalHotkeys } from './useGlobalHotkeys';

const SECTIONS: NavItem['section'][] = ['Service', 'Money', 'Back office'];

/** Built-in sidebar by permission, used until the server's menu has loaded (or when it cannot be fetched, e.g. offline). */
function staticGroups(perms: string[]): MenuGroup[] {
  const items = navFor(perms);
  return SECTIONS.map((section) => ({
    key: section,
    title: section,
    icon: items[0]?.icon ?? UtensilsCrossed,
    links: items
      .filter((i) => i.section === section)
      .map((i) => ({ key: i.to, title: i.label, to: i.to, icon: i.icon })),
  })).filter((g) => g.links.length > 0);
}

const linkClass =
  (collapsed: boolean) =>
  ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex min-h-11 items-center gap-3 rounded-[6px] px-3 text-sm text-white/85 hover:bg-white/10',
      isActive && 'bg-white font-medium text-primary hover:bg-white',
      collapsed && 'justify-center px-0',
    );

/**
 * The sidebar, built from the signed-in user's menu (GET /auth/menu): the server sends only the active screens their
 * role may view. Collapsed, a group shows one icon that opens its first screen.
 */
function SideNav({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { t } = useTranslation();
  const perms = useAuthStore((s) => s.permissions);
  const menu = useMyMenu();
  const groups = menu.data ? menuGroups(menu.data) : staticGroups(perms);
  const location = useLocation();

  const item = (key: string, to: string, label: string, Icon: MenuGroup['icon'], active?: boolean) => {
    const link = (
      <NavLink
        to={to}
        end={to === '/'}
        onClick={onNavigate}
        className={active === undefined ? linkClass(collapsed) : linkClass(collapsed)({ isActive: active })}
      >
        <Icon className="size-5 shrink-0" aria-hidden />
        {collapsed ? <span className="sr-only">{label}</span> : label}
      </NavLink>
    );
    return <li key={key}>{collapsed ? <Tooltip content={label}>{link}</Tooltip> : link}</li>;
  };

  return (
    <nav aria-label={t('Main')} className="flex-1 overflow-y-auto p-2" aria-busy={menu.isLoading || undefined}>
      {groups.map((g) => (
        <div key={g.key || 'top'} className="mb-3">
          {!collapsed && g.title && (
            <div className="px-3 pb-1 text-xs font-semibold tracking-wide text-white/60 uppercase">{t(g.title)}</div>
          )}
          <ul className="space-y-0.5">
            {collapsed && menu.data && g.title && g.links.length > 1
              ? item(
                  g.key,
                  g.links[0]!.to,
                  t(g.title),
                  g.icon,
                  g.links.some((l) => location.pathname.startsWith(l.to)),
                )
              : g.links.map((l) => item(l.key, l.to, t(l.title), l.icon))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Back-office layout: navy sidebar (collapsible; a drawer on phones), top bar, offline banner, content. */
export function AppShell() {
  const { t } = useTranslation();
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggle = useUiStore((s) => s.toggleSidebar);
  const [drawer, setDrawer] = useState(false);
  const navigation = useNavigation();
  const location = useLocation();
  useTablesHub(true);
  useGlobalHotkeys();
  const [seenPath, setSeenPath] = useState(location.pathname);
  if (location.pathname !== seenPath) {
    setSeenPath(location.pathname);
    setDrawer(false);
  }

  return (
    <div className="bg-canvas flex h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-2"
      >
        {t('Skip to content')}
      </a>
      <aside className={cn('bg-primary pos:flex hidden shrink-0 flex-col text-white', collapsed ? 'w-16' : 'w-60')}>
        <div className={cn('flex h-14 items-center gap-2 px-4 font-semibold', collapsed && 'justify-center px-0')}>
          <UtensilsCrossed className="size-5" aria-hidden />
          {!collapsed && <span>{t('Restaurant Billing')}</span>}
        </div>
        <SideNav collapsed={collapsed} />
        <Button
          variant="ghost"
          className="m-2 text-white hover:bg-white/10"
          onClick={toggle}
          aria-label={collapsed ? t('Expand sidebar') : t('Collapse sidebar')}
        >
          {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
        </Button>
      </aside>
      {drawer && (
        <div className="pos:hidden fixed inset-0 z-40" role="dialog" aria-modal aria-label={t('Navigation')}>
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label={t('Close navigation')}
            onClick={() => setDrawer(false)}
          />
          <aside className="bg-primary relative flex h-full w-72 flex-col text-white">
            <div className="flex h-14 items-center gap-2 px-4 font-semibold">
              <UtensilsCrossed className="size-5" aria-hidden />
              {t('Restaurant Billing')}
            </div>
            <SideNav collapsed={false} onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <OfflineBanner />
        <TopBar onMenu={() => setDrawer(true)} />
        {navigation.state === 'loading' && (
          <div className="bg-primary h-0.5 animate-pulse" role="progressbar" aria-label={t('Loading')} />
        )}
        <main id="main" className="tablet:p-6 flex-1 overflow-y-auto p-4">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
