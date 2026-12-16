import {
  BarChart3,
  BadgePercent,
  ChefHat,
  ClipboardList,
  Image,
  LayoutGrid,
  PanelLeft,
  Percent,
  Printer,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { Perm } from '@/shared/constants/permissions';

export type SettingsGroup = 'Business' | 'Access & people' | 'Customize';

export const SETTINGS_GROUPS: readonly SettingsGroup[] = ['Business', 'Access & people', 'Customize'];

export interface SettingsSection {
  /** Path segment under /settings. */
  id: string;
  label: string;
  group: SettingsGroup;
  icon: LucideIcon;
  /** Every one of these is needed (the route guards check the same). */
  perms: readonly string[];
}

/** Every configurable area of the app, in the order of the settings section list. */
export const SETTINGS_SECTIONS: readonly SettingsSection[] = [
  { id: 'general', label: 'General', group: 'Business', icon: SlidersHorizontal, perms: [Perm.SettingsManage] },
  { id: 'branding', label: 'Branding', group: 'Business', icon: Image, perms: [Perm.SettingsManage] },
  { id: 'tables', label: 'Tables', group: 'Business', icon: LayoutGrid, perms: [Perm.SettingsManage] },
  { id: 'kitchen-stations', label: 'Kitchen stations', group: 'Business', icon: ChefHat, perms: [Perm.SettingsManage] },
  { id: 'taxes', label: 'Taxes', group: 'Business', icon: Percent, perms: [Perm.SettingsManage] },
  { id: 'discounts', label: 'Discounts', group: 'Business', icon: BadgePercent, perms: [Perm.SettingsManage] },
  { id: 'printers', label: 'Printers', group: 'Business', icon: Printer, perms: [Perm.SettingsManage] },
  {
    id: 'new-outlet',
    label: 'New outlet',
    group: 'Business',
    icon: Store,
    perms: [Perm.SettingsManage, Perm.OutletSwitch],
  },
  { id: 'users', label: 'Users', group: 'Access & people', icon: UserCog, perms: [Perm.UserManage] },
  { id: 'roles', label: 'Roles & permissions', group: 'Access & people', icon: ShieldCheck, perms: [Perm.UserManage] },
  { id: 'staff', label: 'Staff', group: 'Access & people', icon: Users, perms: [Perm.StaffManage] },
  { id: 'audit-log', label: 'Audit log', group: 'Access & people', icon: ClipboardList, perms: [Perm.AuditView] },
  { id: 'navigation', label: 'Navigation menu', group: 'Customize', icon: PanelLeft, perms: [Perm.SettingsManage] },
  { id: 'reports', label: 'Reports', group: 'Customize', icon: BarChart3, perms: [Perm.SettingsManage] },
];

/** Every permission that opens at least one settings section (the sidebar's Settings entry needs any of them). */
export const SETTINGS_PERMS: readonly string[] = [...new Set(SETTINGS_SECTIONS.flatMap((s) => s.perms))];

export const canOpenSection = (section: SettingsSection, perms: readonly string[]) =>
  section.perms.every((p) => perms.includes(p));

export const sectionsFor = (perms: readonly string[]) => SETTINGS_SECTIONS.filter((s) => canOpenSection(s, perms));

/** The first section the user may open, or null when there is none. */
export function settingsHome(perms: readonly string[]): string | null {
  const first = sectionsFor(perms)[0];
  return first ? `/settings/${first.id}` : null;
}

/** Old /admin/* screens and where they live now. */
const ADMIN_MOVES: Record<string, string> = {
  outlet: '/settings/general',
  users: '/settings/users',
  roles: '/settings/roles',
  staff: '/settings/staff',
  taxes: '/settings/taxes',
  discounts: '/settings/discounts',
  tables: '/settings/tables',
  printers: '/settings/printers',
  audit: '/settings/audit-log',
};

/** Where an old /admin URL now lives; unknown admin paths go to the settings home. Query string and hash are kept. */
export function adminRedirectTarget(pathname: string, search = '', hash = ''): string {
  const segment = pathname.replace(/^\/admin\/?/, '').split('/')[0] ?? '';
  return `${ADMIN_MOVES[segment] ?? '/settings'}${search}${hash}`;
}
