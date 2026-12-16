import { ArrowLeft, Menu, UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, useLocation, useNavigation } from 'react-router';
import { homePath } from '@/features/auth';
import { OfflineBanner } from '@/shared/components/OfflineBanner';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/cn';
import { useAuthStore } from '@/stores/authStore';
import { navLabel, useNav } from '../navigation';
import { useTablesHub } from '../useTablesHub';
import { SideNav } from './SideNav';
import { TopBar } from './TopBar';
import { useGlobalHotkeys } from './useGlobalHotkeys';

/**
 * Full-screen POS layout for tables, ordering and billing, with a bottom tab bar at every width (also on 1366px
 * terminals) and a "More" entry that opens the full navigation (bills, shifts, customers, back office).
 */
export function PosLayout() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user)!;
  const navigation = useNavigation();
  const location = useLocation();
  // the bottom tabs follow the saved navigation layout (order, names, hidden entries); the pos flag still picks them
  const nav = useNav();
  const tabs = nav.filter((i) => i.pos);
  const more = nav.some((i) => !i.pos);
  const home = homePath(user);
  const [drawer, setDrawer] = useState(false);
  const [seenPath, setSeenPath] = useState(location.pathname);
  if (location.pathname !== seenPath) {
    setSeenPath(location.pathname);
    setDrawer(false);
  }
  useTablesHub(true);
  useGlobalHotkeys();

  return (
    <div className="bg-canvas relative flex h-dvh flex-col overflow-hidden" data-pos>
      <OfflineBanner />
      <TopBar
        start={
          home === '/' && (
            <Button variant="ghost" size="icon" asChild>
              <Link to="/" aria-label={t('Back to dashboard')}>
                <ArrowLeft />
              </Link>
            </Button>
          )
        }
      />
      {navigation.state === 'loading' && (
        <div className="bg-primary h-0.5 animate-pulse" role="progressbar" aria-label={t('Loading')} />
      )}
      <main id="main" className="scroll-area pos:p-4 relative min-h-0 flex-1 overflow-y-auto p-3">
        <Outlet />
      </main>
      {tabs.length + (more ? 1 : 0) > 1 && (
        <nav
          aria-label={t('POS')}
          className="border-border flex shrink-0 border-t bg-white pb-[env(safe-area-inset-bottom)]"
        >
          {tabs.map((item) => (
            <NavLink
              key={item.id}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs',
                  isActive ? 'text-primary font-semibold' : 'text-muted',
                )
              }
            >
              <item.icon className="size-5" aria-hidden />
              {navLabel(item, t)}
            </NavLink>
          ))}
          {more && (
            <button
              type="button"
              onClick={() => setDrawer(true)}
              aria-haspopup="dialog"
              aria-expanded={drawer}
              className="text-muted flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs"
            >
              <Menu className="size-5" aria-hidden />
              {t('More')}
            </button>
          )}
        </nav>
      )}
      {drawer && (
        <div
          className="fixed inset-0 z-40"
          role="dialog"
          aria-modal
          aria-label={t('Navigation')}
          onKeyDown={(e) => e.key === 'Escape' && setDrawer(false)}
        >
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
    </div>
  );
}
