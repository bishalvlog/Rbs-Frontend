import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, useLocation, useNavigation } from 'react-router';
import { OfflineBanner } from '@/shared/components/OfflineBanner';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/cn';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { useTablesHub } from '../useTablesHub';
import { SidebarBrand, SidebarUser } from './SidebarParts';
import { SideNav } from './SideNav';
import { TopBar } from './TopBar';
import { useGlobalHotkeys } from './useGlobalHotkeys';

/**
 * Back-office layout: dark green sidebar with the outlet brand, navigation and user card (collapsible; a drawer on
 * phones), top bar, offline banner, content.
 */
export function AppShell() {
  const { t } = useTranslation();
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggle = useUiStore((s) => s.toggleSidebar);
  const [drawer, setDrawer] = useState(false);
  const navigation = useNavigation();
  const location = useLocation();
  // the hub refuses users who still have to change a temporary password
  useTablesHub(!useAuthStore((s) => s.user?.mustChangePassword));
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
      <aside
        className={cn(
          'bg-sidebar text-sidebar-ink pos:flex hidden shrink-0 flex-col px-3 pt-6 pb-4',
          collapsed ? 'w-20' : 'w-64',
        )}
      >
        <SidebarBrand collapsed={collapsed} />
        <SideNav collapsed={collapsed} />
        <Button
          variant="ghost"
          className="text-sidebar-muted mt-2 hover:bg-white/10 hover:text-white"
          onClick={toggle}
          aria-label={collapsed ? t('Expand sidebar') : t('Collapse sidebar')}
        >
          {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
        </Button>
        <SidebarUser collapsed={collapsed} />
      </aside>
      {drawer && (
        <div className="pos:hidden fixed inset-0 z-40" role="dialog" aria-modal aria-label={t('Navigation')}>
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label={t('Close navigation')}
            onClick={() => setDrawer(false)}
          />
          <aside className="bg-sidebar text-sidebar-ink relative flex h-full w-70 flex-col px-3 pt-6 pb-4">
            <SidebarBrand />
            <SideNav collapsed={false} onNavigate={() => setDrawer(false)} />
            <SidebarUser />
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <OfflineBanner />
        <TopBar onMenu={() => setDrawer(true)} logoClassName="pos:hidden" />
        {navigation.state === 'loading' && (
          <div className="bg-accent h-0.5 animate-pulse" role="progressbar" aria-label={t('Loading')} />
        )}
        <main id="main" className="scroll-area tablet:px-8 tablet:py-7 relative min-h-0 flex-1 overflow-y-auto p-4">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
