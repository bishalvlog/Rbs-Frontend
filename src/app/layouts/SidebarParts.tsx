import { LogOut, UtensilsCrossed } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useLogout } from '@/features/auth';
import { Avatar } from '@/shared/components/ui/display';
import { Tooltip } from '@/shared/components/ui/misc';
import { useOutletSettings } from '@/shared/hooks/useOutletSettings';
import { cn } from '@/shared/lib/cn';
import { apiAssetUrl } from '@/shared/lib/outletImages';
import { useAuthStore } from '@/stores/authStore';

/**
 * Brand block at the top of the dark sidebar: the outlet's uploaded logo (or a neutral mark on the accent tile), its
 * name and address. Nothing is hard-coded: the brand follows the outlet switcher.
 */
export function SidebarBrand({ collapsed = false }: { collapsed?: boolean }) {
  const settings = useOutletSettings();
  const user = useAuthStore((s) => s.user);
  const src = apiAssetUrl(settings.data?.logoUrl);
  const [failed, setFailed] = useState<string | null>(null);
  const name = settings.data?.name ?? user?.outletName ?? '';
  return (
    <div className={cn('flex items-center gap-2.5 px-2.5 pt-1 pb-5', collapsed && 'justify-center px-0')}>
      {src && failed !== src ? (
        <img
          src={src}
          alt=""
          className="size-9 shrink-0 rounded-[10px] bg-white object-contain"
          onError={() => setFailed(src)}
        />
      ) : (
        <span className="bg-accent text-accent-ink grid size-9 shrink-0 place-items-center rounded-[10px]" aria-hidden>
          <UtensilsCrossed className="size-5" />
        </span>
      )}
      {!collapsed && (
        <div className="min-w-0">
          <div className="font-display truncate text-lg leading-tight font-bold">{name}</div>
          {settings.data?.address && <div className="text-sidebar-muted truncate text-xs">{settings.data.address}</div>}
        </div>
      )}
    </div>
  );
}

/** Signed-in user card at the bottom of the sidebar, with sign-out. */
export function SidebarUser({ collapsed = false }: { collapsed?: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useLogout();
  if (!user) return null;
  const signOut = () => logout.mutate(undefined, { onSettled: () => navigate('/login', { replace: true }) });
  const button = (
    <button
      type="button"
      onClick={signOut}
      disabled={logout.isPending}
      className="text-sidebar-muted tap-target shrink-0 hover:bg-white/10 hover:text-white"
      aria-label={t('Sign out')}
    >
      <LogOut className="size-4" />
    </button>
  );
  if (collapsed)
    return (
      <div className="flex justify-center pt-2">
        <Tooltip content={t('Sign out')}>{button}</Tooltip>
      </div>
    );
  return (
    <div className="rounded-input mt-2 flex items-center gap-2.5 bg-white/6 p-2.5">
      <Avatar name={user.displayName} src={user.photoUrl} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold">{user.displayName}</div>
        <div className="text-sidebar-muted truncate text-xs">{t(user.role)}</div>
      </div>
      {button}
    </div>
  );
}
