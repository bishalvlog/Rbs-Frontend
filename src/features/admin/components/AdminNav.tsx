import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { useMyMenu } from '@/features/auth';
import { useAuthStore } from '@/stores/authStore';
import { Perm } from '@/shared/constants/permissions';
import { cn } from '@/shared/lib/cn';
import { menuGroups } from '@/shared/lib/navMenu';

export const ADMIN_LINKS = [
  { to: '/admin/outlet', label: 'Outlet', perm: Perm.SettingsManage },
  { to: '/admin/users', label: 'Users', perm: Perm.UserManage },
  { to: '/admin/roles', label: 'Roles', perm: Perm.UserManage },
  { to: '/admin/staff', label: 'Staff', perm: Perm.StaffManage },
  { to: '/admin/taxes', label: 'Taxes', perm: Perm.SettingsManage },
  { to: '/admin/discounts', label: 'Discounts', perm: Perm.SettingsManage },
  { to: '/admin/tables', label: 'Tables', perm: Perm.SettingsManage },
  { to: '/admin/printers', label: 'Printers', perm: Perm.SettingsManage },
  { to: '/admin/menus', label: 'Navigation menu', perm: Perm.RoleManage },
  { to: '/admin/audit', label: 'Audit log', perm: Perm.AuditView },
  { to: '/admin/errors', label: 'Error log', perm: Perm.ErrorView },
] as const;

/** Admin screens that have no entry in the server's navigation menu, so they are always added by permission. */
const NOT_IN_MENU: readonly string[] = ['/admin/tables'];

interface Tab {
  to: string;
  label: string;
}

/**
 * Tabs across the settings and admin screens. They come from the signed-in user's menu (the screens under /admin/ the
 * server lets them view), so hiding or renaming a menu entry changes them too; the built-in list is used until it loads.
 */
function useAdminTabs(): Tab[] {
  const perms = useAuthStore((s) => s.permissions);
  const menu = useMyMenu();
  const extra = ADMIN_LINKS.filter((l) => NOT_IN_MENU.includes(l.to) && perms.includes(l.perm)).map((l) => ({
    to: l.to,
    label: l.label,
  }));
  if (!menu.data) return ADMIN_LINKS.filter((l) => perms.includes(l.perm)).map((l) => ({ to: l.to, label: l.label }));

  const tabs: Tab[] = menuGroups(menu.data)
    .flatMap((g) => g.links)
    .filter((l) => l.to.startsWith('/admin/'))
    .map((l) => ({ to: l.to, label: l.title }));
  // settings screens first, then the extras (tables setup), then the admin screens
  const lastSetting = tabs.reduce(
    (at, tab, i) =>
      ['/admin/outlet', '/admin/taxes', '/admin/discounts', '/admin/printers'].includes(tab.to) ? i : at,
    -1,
  );
  tabs.splice(lastSetting + 1, 0, ...extra.filter((x) => !tabs.some((tab) => tab.to === x.to)));
  return tabs;
}

/** Tabs across the admin screens the user may open. */
export function AdminNav() {
  const { t } = useTranslation();
  const tabs = useAdminTabs();
  return (
    <nav aria-label={t('Administration')} className="border-border mb-4 flex gap-1 overflow-x-auto border-b">
      {tabs.map((l) => (
        <NavLink
          key={l.to}
          to={l.to}
          className={({ isActive }) =>
            cn(
              'inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-medium whitespace-nowrap',
              isActive ? 'border-primary text-primary' : 'text-muted hover:text-ink border-transparent',
            )
          }
        >
          {t(l.label)}
        </NavLink>
      ))}
    </nav>
  );
}
