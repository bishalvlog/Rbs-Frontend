import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown, LogOut, Menu as MenuIcon, UserRound, UsersRound } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { useHubStore } from '@/api/signalr';
import { LanguageSwitch, PinSwitch, homePath, useLogout } from '@/features/auth';
import { useCurrentShift } from '@/features/shifts';
import { usePerm } from '@/shared/components/Can';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent } from '@/shared/components/ui/dialog';
import { Select } from '@/shared/components/ui/input';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/shared/components/ui/misc';
import { Perm } from '@/shared/constants/permissions';
import { cn } from '@/shared/lib/cn';
import { localTime } from '@/shared/lib/dates';
import { useAuthStore } from '@/stores/authStore';
import { useOfflineStore } from '@/stores/offlineStore';
import { useUiStore } from '@/stores/uiStore';

/** Outlet name or switcher (outlet.switch), as the design's top bar asks. Switching reloads every query for the new outlet. */
function OutletSwitcher() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user)!;
  const outletId = useAuthStore((s) => s.outletId);
  const canSwitch = usePerm(Perm.OutletSwitch) && user.outlets.length > 1;
  if (!canSwitch) return <span className="truncate font-semibold">{user.outletName}</span>;
  return (
    <Select
      aria-label={t('Outlet')}
      value={outletId ?? user.outletId}
      className="h-9 w-auto min-w-40 font-semibold"
      onChange={(e) => {
        const id = Number(e.target.value);
        useAuthStore.getState().setOutlet(id);
        useUiStore.getState().setLastOutletId(id);
        void qc.resetQueries();
      }}
    >
      {user.outlets.map((o) => <option key={o.outletId} value={o.outletId}>{o.name}</option>)}
    </Select>
  );
}

function ShiftStatus() {
  const { t } = useTranslation();
  const allowed = usePerm(Perm.ShiftManage);
  const shift = useCurrentShift();
  if (!allowed || shift.isLoading) return null;
  return (
    <Link to="/shifts" className={cn('hidden items-center gap-2 rounded-full px-3 py-1 text-xs font-medium tablet:inline-flex', shift.data ? 'bg-success/10 text-success-strong' : 'bg-amber-100 text-amber-900')}>
      <span className={cn('size-2 rounded-full', shift.data ? 'bg-success' : 'bg-amber-500')} aria-hidden />
      {shift.data ? t('Shift open since {{time}}', { time: localTime(shift.data.openedAt) }) : t('No open shift')}
    </Link>
  );
}

/** Online and live-update indicator; colour is backed by text for screen readers and colour-blind users. */
function ConnectionDot() {
  const { t } = useTranslation();
  const online = useOfflineStore((s) => s.online);
  const live = useHubStore((s) => s.connected.tables);
  const label = !online ? t('Offline') : live ? t('Live') : t('Online, live updates reconnecting');
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted" title={label}>
      <span className={cn('size-2.5 rounded-full', !online ? 'bg-danger' : live ? 'bg-success' : 'bg-amber-500')} aria-hidden />
      <span className="hidden pos:inline">{label}</span>
      <span className="sr-only pos:hidden">{label}</span>
    </span>
  );
}

function UserMenu() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user)!;
  const outletId = useAuthStore((s) => s.outletId);
  const logout = useLogout();
  const [switching, setSwitching] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="gap-2">
            <UserRound aria-hidden />
            <span className="hidden max-w-36 truncate tablet:inline">{user.displayName}</span>
            <ChevronDown className="size-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-56">
          <div className="px-3 py-2 text-sm">
            <div className="font-medium">{user.displayName}</div>
            <div className="text-xs text-muted">{t(user.role)}</div>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => navigate('/profile')}><UserRound className="size-4" />{t('My profile')}</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setSwitching(true)}><UsersRound className="size-4" />{t('Switch user (PIN)')}</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => logout.mutate(undefined, { onSettled: () => navigate('/login', { replace: true }) })}><LogOut className="size-4" />{t('Sign out')}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {switching && (
        <Dialog open onOpenChange={(o) => !o && setSwitching(false)}>
          <DialogContent title={t('Switch user')} description={t('Tap your name and enter your PIN.')}>
            <PinSwitch
              outletId={outletId}
              onSignedIn={() => {
                setSwitching(false);
                const me = useAuthStore.getState().user;
                if (me) navigate(homePath(me), { replace: true });
              }}
            />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

/** Top bar shared by the back-office shell and the POS layout. */
export function TopBar({ onMenu, start, className }: { onMenu?: () => void; start?: ReactNode; className?: string }) {
  const { t } = useTranslation();
  return (
    <header className={cn('flex h-14 shrink-0 items-center gap-3 border-b border-border bg-white px-3', className)}>
      {onMenu && <Button size="icon" variant="ghost" aria-label={t('Open navigation')} onClick={onMenu} className="pos:hidden"><MenuIcon /></Button>}
      {start}
      <OutletSwitcher />
      <ShiftStatus />
      <div className="ms-auto flex items-center gap-2">
        <ConnectionDot />
        <LanguageSwitch className="hidden tablet:inline-flex" />
        <UserMenu />
      </div>
    </header>
  );
}
