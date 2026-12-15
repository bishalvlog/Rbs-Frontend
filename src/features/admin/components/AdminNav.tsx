import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { useAuthStore } from '@/stores/authStore';
import { Perm } from '@/shared/constants/permissions';
import { cn } from '@/shared/lib/cn';

export const ADMIN_LINKS = [
  { to: '/admin/outlet', label: 'Outlet', perm: Perm.SettingsManage },
  { to: '/admin/users', label: 'Users', perm: Perm.UserManage },
  { to: '/admin/roles', label: 'Roles', perm: Perm.UserManage },
  { to: '/admin/staff', label: 'Staff', perm: Perm.StaffManage },
  { to: '/admin/taxes', label: 'Taxes', perm: Perm.SettingsManage },
  { to: '/admin/discounts', label: 'Discounts', perm: Perm.SettingsManage },
  { to: '/admin/tables', label: 'Tables', perm: Perm.SettingsManage },
  { to: '/admin/printers', label: 'Printers', perm: Perm.SettingsManage },
  { to: '/admin/audit', label: 'Audit log', perm: Perm.AuditView },
] as const;

/** Tabs across the admin screens the user may open. */
export function AdminNav() {
  const { t } = useTranslation();
  const perms = useAuthStore((s) => s.permissions);
  return (
    <nav aria-label={t('Administration')} className="mb-4 flex gap-1 overflow-x-auto border-b border-border">
      {ADMIN_LINKS.filter((l) => perms.includes(l.perm)).map((l) => (
        <NavLink
          key={l.to}
          to={l.to}
          className={({ isActive }) => cn('inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-medium whitespace-nowrap', isActive ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-ink')}
        >
          {t(l.label)}
        </NavLink>
      ))}
    </nav>
  );
}
