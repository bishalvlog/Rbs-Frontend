import { PanelLeftClose, PanelLeftOpen, UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, Outlet, useLocation, useNavigation } from 'react-router';
import { OfflineBanner } from '@/shared/components/OfflineBanner';
import { Button } from '@/shared/components/ui/button';
import { Tooltip } from '@/shared/components/ui/misc';
import { cn } from '@/shared/lib/cn';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { navFor, type NavItem } from '../navigation';
import { useTablesHub } from '../useTablesHub';
import { TopBar } from './TopBar';
import { useGlobalHotkeys } from './useGlobalHotkeys';

const SECTIONS: NavItem['section'][] = ['Service', 'Money', 'Back office'];

function SideNav({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { t } = useTranslation();
  const perms = useAuthStore((s) => s.permissions);
  const items = navFor(perms);
  return (
    <nav aria-label={t('Main')} className="flex-1 overflow-y-auto p-2">
      {SECTIONS.map((section) => {
        const list = items.filter((i) => i.section === section);
        if (!list.length) return null;
        return (
          <div key={section} className="mb-3">
            {!collapsed && <div className="px-3 pb-1 text-xs font-semibold tracking-wide text-white/60 uppercase">{t(section)}</div>}
            <ul className="space-y-0.5">
              {list.map((item) => {
                const link = (
                  <NavLink
                    to={item.to}
                    end={item.to === '/'}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn('flex min-h-11 items-center gap-3 rounded-[6px] px-3 text-sm text-white/85 hover:bg-white/10', isActive && 'bg-white font-medium text-primary hover:bg-white', collapsed && 'justify-center px-0')
                    }
                  >
                    <item.icon className="size-5 shrink-0" aria-hidden />
                    {collapsed ? <span className="sr-only">{t(item.label)}</span> : t(item.label)}
                  </NavLink>
                );
                return <li key={item.to}>{collapsed ? <Tooltip content={t(item.label)}>{link}</Tooltip> : link}</li>;
              })}
            </ul>
          </div>
        );
      })}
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
    <div className="flex h-dvh bg-canvas">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-2">{t('Skip to content')}</a>
      <aside className={cn('hidden shrink-0 flex-col bg-primary text-white pos:flex', collapsed ? 'w-16' : 'w-60')}>
        <div className={cn('flex h-14 items-center gap-2 px-4 font-semibold', collapsed && 'justify-center px-0')}>
          <UtensilsCrossed className="size-5" aria-hidden />
          {!collapsed && <span>{t('Restaurant Billing')}</span>}
        </div>
        <SideNav collapsed={collapsed} />
        <Button variant="ghost" className="m-2 text-white hover:bg-white/10" onClick={toggle} aria-label={collapsed ? t('Expand sidebar') : t('Collapse sidebar')}>
          {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
        </Button>
      </aside>
      {drawer && (
        <div className="fixed inset-0 z-40 pos:hidden" role="dialog" aria-modal aria-label={t('Navigation')}>
          <button type="button" className="absolute inset-0 bg-black/40" aria-label={t('Close navigation')} onClick={() => setDrawer(false)} />
          <aside className="relative flex h-full w-72 flex-col bg-primary text-white">
            <div className="flex h-14 items-center gap-2 px-4 font-semibold"><UtensilsCrossed className="size-5" aria-hidden />{t('Restaurant Billing')}</div>
            <SideNav collapsed={false} onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <OfflineBanner />
        <TopBar onMenu={() => setDrawer(true)} />
        {navigation.state === 'loading' && <div className="h-0.5 animate-pulse bg-primary" role="progressbar" aria-label={t('Loading')} />}
        <main id="main" className="flex-1 overflow-y-auto p-4 tablet:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
