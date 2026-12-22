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
import { Avatar } from '@/shared/components/ui/display';
import { Dialog, DialogContent } from '@/shared/components/ui/dialog';
import { Select } from '@/shared/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/components/ui/misc';
import { Perm } from '@/shared/constants/permissions';
import { useOutletSettings } from '@/shared/hooks/useOutletSettings';
import { cn } from '@/shared/lib/cn';
import { localTime } from '@/shared/lib/dates';
import { apiAssetUrl } from '@/shared/lib/outletImages';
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
      {user.outlets.map((o) => (
        <option key={o.outletId} value={o.outletId}>
          {o.name}
        </option>
      ))}
    </Select>
  );
}

/** The outlet's uploaded logo, if it has one; it changes with the outlet switcher because settings are per outlet. */
function OutletLogo({ className }: { className?: string }) {
  const settings = useOutletSettings();
  const src = apiAssetUrl(settings.data?.logoUrl);
  const [failed, setFailed] = useState<string | null>(null);
  if (!src || failed === src) return null;
  return (
    <img
      src={src}
      alt=""
      className={cn('size-9 shrink-0 rounded-[10px] object-contain', className)}
      onError={() => setFailed(src)}
    />
  );
}

function ShiftStatus() {
  const { t } = useTranslation();
  const allowed = usePerm(Perm.ShiftManage);
  const shift = useCurrentShift();
  if (!allowed || shift.isLoading) return null;
  return (
    <Link
      to="/shifts"
      className={cn(
        'tablet:inline-flex hidden items-center gap-2 rounded-full px-3 py-1 text-xs font-medium',
        shift.data ? 'bg-success-tint text-success' : 'bg-warning-tint text-warning',
      )}
    >
      <span className={cn('size-2 rounded-full', shift.data ? 'bg-success' : 'bg-accent')} aria-hidden />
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
    <span className="text-muted inline-flex items-center gap-1.5 text-xs" title={label}>
      <span
        className={cn('size-2.5 rounded-full', !online ? 'bg-danger' : live ? 'bg-success' : 'bg-accent')}
        aria-hidden
      />
      <span className="pos:inline hidden">{label}</span>
      <span className="pos:hidden sr-only">{label}</span>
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
          <Button variant="ghost" className="gap-2 ps-1.5">
            <Avatar name={user.displayName} src={user.photoUrl} className="size-8 text-xs" />
            <span className="tablet:inline hidden max-w-36 truncate">{user.displayName}</span>
            <ChevronDown className="size-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-56">
          <div className="px-3 py-2 text-sm">
            <div className="font-medium">{user.displayName}</div>
            <div className="text-muted text-xs">{t(user.role)}</div>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => navigate('/profile')}>
            <UserRound className="size-4" />
            {t('My profile')}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setSwitching(true)}>
            <UsersRound className="size-4" />
            {t('Switch user (PIN)')}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => logout.mutate(undefined, { onSettled: () => navigate('/login', { replace: true }) })}
          >
            <LogOut className="size-4" />
            {t('Sign out')}
          </DropdownMenuItem>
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
export function TopBar({
  onMenu,
  start,
  className,
  logoClassName,
}: {
  onMenu?: () => void;
  start?: ReactNode;
  className?: string;
  /** Hides the logo where the sidebar already shows it. */
  logoClassName?: string;
}) {
  const { t } = useTranslation();
  return (
    <header
      className={cn(
        'border-divider tablet:h-16 flex h-14 shrink-0 items-center gap-3 border-b bg-white px-4',
        className,
      )}
    >
      {onMenu && (
        <Button size="icon" variant="ghost" aria-label={t('Open navigation')} onClick={onMenu} className="pos:hidden">
          <MenuIcon />
        </Button>
      )}
      {start}
      <OutletLogo className={logoClassName} />
      <OutletSwitcher />
      <ShiftStatus />
      <div className="ms-auto flex items-center gap-2">
        <ConnectionDot />
        <LanguageSwitch className="tablet:inline-flex hidden" />
        <UserMenu />
      </div>
    </header>
  );
}
