import { PanelLeftClose, PanelLeftOpen, UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, useLocation, useNavigation } from 'react-router';
import { OfflineBanner } from '@/shared/components/OfflineBanner';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/cn';
import { useUiStore } from '@/stores/uiStore';
import { useTablesHub } from '../useTablesHub';
import { SideNav } from './SideNav';
import { TopBar } from './TopBar';
import { useGlobalHotkeys } from './useGlobalHotkeys';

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
    <div className="bg-canvas relative flex h-dvh overflow-hidden">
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
        <main id="main" className="scroll-area tablet:p-6 relative min-h-0 flex-1 overflow-y-auto p-4">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
