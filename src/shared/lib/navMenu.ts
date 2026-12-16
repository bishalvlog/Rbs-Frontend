import {
  BarChart3,
  BookOpen,
  CalendarClock,
  ChefHat,
  ClipboardList,
  Circle,
  LayoutDashboard,
  LayoutGrid,
  Package,
  ReceiptText,
  Settings,
  Shield,
  ShoppingBag,
  Timer,
  Truck,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { UserMenuDto } from '@/api/types';

/**
 * Screens of the server's navigation menu (NavMenu.Key) and where they live in this app. The server's seeded routes
 * (/dashboard, /settings/taxes, …) differ from ours, so built-in screens are matched by key; null means the screen has
 * no page here yet and is left out. Menus added at runtime with other keys use their own route.
 */
export const MENU_ROUTES: Record<string, string | null> = {
  dashboard: '/',
  tables: '/tables',
  orders: '/orders/new',
  kitchen: '/kitchen',
  bills: '/bills',
  shifts: '/shifts',
  reservations: '/reservations',
  customers: '/customers',
  'food-menu': '/menu',
  inventory: '/inventory',
  purchasing: '/purchasing/orders',
  reports: '/reports/daily-sales',
  'settings.outlet': '/admin/outlet',
  'settings.taxes': '/admin/taxes',
  'settings.discounts': '/admin/discounts',
  // kitchen stations are edited on the outlet settings screen
  'settings.stations': '/admin/outlet',
  'settings.printers': '/admin/printers',
  'settings.system': null,
  'admin.users': '/admin/users',
  'admin.roles': '/admin/roles',
  'admin.staff': '/admin/staff',
  'admin.menus': '/admin/menus',
  'admin.audit': '/admin/audit',
  'admin.errors': '/admin/errors',
};

/** The app route for a menu entry, or null when it has no screen here (a group, or a screen not built yet). */
export function menuRoute(m: Pick<UserMenuDto, 'key' | 'route'>): string | null {
  if (m.key in MENU_ROUTES) return MENU_ROUTES[m.key] ?? null;
  return m.route?.startsWith('/') ? m.route : null;
}

/** Icon names the server may store (NavMenu.Icon) and how they are drawn. */
export const MENU_ICONS: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  table: LayoutGrid,
  receipt: ShoppingBag,
  chef: ChefHat,
  invoice: ReceiptText,
  wallet: Wallet,
  clock: Timer,
  calendar: CalendarClock,
  users: Users,
  book: BookOpen,
  box: Package,
  truck: Truck,
  chart: BarChart3,
  settings: Settings,
  shield: Shield,
  list: ClipboardList,
};

export const menuIcon = (name: string | null | undefined): LucideIcon => (name && MENU_ICONS[name]) || Circle;

export interface MenuLink {
  key: string;
  title: string;
  to: string;
  icon: LucideIcon;
}

export interface MenuGroup {
  key: string;
  /** null for top-level screens shown without a heading. */
  title: string | null;
  icon: LucideIcon;
  links: MenuLink[];
}

/**
 * The server's menu tree as sidebar groups: top-level screens together first, then one group per parent with the
 * screens below it (deeper levels are flattened into their top-level group). Screens without a page here and repeated
 * routes are dropped, and so are groups left empty.
 */
export function menuGroups(menu: UserMenuDto[]): MenuGroup[] {
  const seen = new Set<string>();
  const link = (m: UserMenuDto, icon: LucideIcon): MenuLink | null => {
    const to = menuRoute(m);
    if (!to || seen.has(to)) return null;
    seen.add(to);
    return { key: m.key, title: m.title, to, icon: m.icon ? menuIcon(m.icon) : icon };
  };
  const leaves = (m: UserMenuDto, icon: LucideIcon): MenuLink[] =>
    m.children.flatMap((c) => [link(c, icon), ...leaves(c, icon)]).filter((l): l is MenuLink => l !== null);

  const top: MenuGroup = { key: '', title: null, icon: Circle, links: [] };
  const groups: MenuGroup[] = [top];
  for (const m of menu) {
    const icon = menuIcon(m.icon);
    if (m.children.length === 0) {
      const l = link(m, icon);
      if (l) top.links.push(l);
    } else {
      const own = link(m, icon);
      groups.push({ key: m.key, title: m.title, icon, links: [...(own ? [own] : []), ...leaves(m, icon)] });
    }
  }
  return groups.filter((g) => g.links.length > 0);
}
