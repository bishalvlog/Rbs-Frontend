import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, useNavigation } from 'react-router';
import { homePath } from '@/features/auth';
import { OfflineBanner } from '@/shared/components/OfflineBanner';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/cn';
import { useAuthStore } from '@/stores/authStore';
import { NAV_ITEMS } from '../navigation';
import { useTablesHub } from '../useTablesHub';
import { TopBar } from './TopBar';
import { useGlobalHotkeys } from './useGlobalHotkeys';

/** Full-screen POS layout for tables, ordering and billing, with a bottom tab bar on tablets and phones. */
export function PosLayout() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user)!;
  const perms = useAuthStore((s) => s.permissions);
  const navigation = useNavigation();
  const tabs = NAV_ITEMS.filter((i) => i.pos && perms.includes(i.perm));
  const home = homePath(user);
  useTablesHub(true);
  useGlobalHotkeys();

  return (
    <div className="flex h-dvh flex-col bg-canvas" data-pos>
      <OfflineBanner />
      <TopBar
        start={
          home === '/' && (
            <Button variant="ghost" size="icon" asChild>
              <Link to="/" aria-label={t('Back to dashboard')}><ArrowLeft /></Link>
            </Button>
          )
        }
      />
      {navigation.state === 'loading' && <div className="h-0.5 animate-pulse bg-primary" role="progressbar" aria-label={t('Loading')} />}
      <main id="main" className="min-h-0 flex-1 overflow-y-auto p-3 pos:p-4">
        <Outlet />
      </main>
      {tabs.length > 1 && (
        <nav aria-label={t('POS')} className="flex shrink-0 border-t border-border bg-white pb-[env(safe-area-inset-bottom)] pos:hidden">
          {tabs.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => cn('flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs', isActive ? 'font-semibold text-primary' : 'text-muted')}
            >
              <item.icon className="size-5" aria-hidden />
              {t(item.label)}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  );
}
