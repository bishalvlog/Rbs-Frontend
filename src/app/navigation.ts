import {
  BarChart3,
  BookOpen,
  CalendarClock,
  ChefHat,
  House,
  LayoutDashboard,
  LayoutGrid,
  Package,
  ReceiptText,
  Settings,
  ShoppingBag,
  Timer,
  Truck,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { TFunction } from 'i18next';
import {
  applyNavLayout,
  SETTINGS_PERMS,
  useLayoutSettings,
  type LaidOutNavItem,
  type NavEntryDto,
  type NavSection,
} from '@/features/settings';
import { Perm } from '@/shared/constants/permissions';
import { useAuthStore } from '@/stores/authStore';

export interface NavItem {
  /** Stable key the saved navigation layout refers to (GET /settings/layout). */
  id: string;
  to: string;
  /** Default name (an i18n key). */
  label: string;
  icon: LucideIcon;
  /** The permission that shows the entry; a list means any one of them. */
  perm: string | readonly string[];
  /** Default section heading in the sidebar. */
  section: NavSection;
  /** Shown in the bottom tab bar on POS tablets. */
  pos?: boolean;
  /** Path prefix that keeps the entry highlighted on its sub-pages (other reports, suppliers, other settings sections). */
  match?: string;
}

/** Whether a nav entry is the current section: its prefix when it has one, else its own path (exact for "/"). */
export function isNavActive(item: Pick<NavItem, 'to' | 'match'>, pathname: string): boolean {
  const base = item.match ?? item.to;
  if (base === '/') return pathname === '/';
  return pathname === base || pathname.startsWith(`${base}/`);
}

/** Default sidebar entries in the order of the frontend design's route table; each is shown only with its permission. */
export const NAV_ITEMS: NavItem[] = [
  {
    id: 'home',
    to: '/home',
    label: 'Home',
    icon: House,
    perm: [Perm.OrderCreate, Perm.BillCreate, Perm.BillPrint, Perm.ReportView, Perm.ShiftManage],
    section: 'Service',
  },
  { id: 'dashboard', to: '/', label: 'Dashboard', icon: LayoutDashboard, perm: Perm.ReportView, section: 'Service' },
  {
    id: 'tables',
    to: '/tables',
    label: 'Tables',
    icon: LayoutGrid,
    perm: Perm.TableView,
    section: 'Service',
    pos: true,
  },
  {
    id: 'takeaway',
    to: '/orders/new',
    label: 'Takeaway & delivery',
    icon: ShoppingBag,
    perm: Perm.OrderCreate,
    section: 'Service',
    pos: true,
  },
  {
    id: 'kitchen',
    to: '/kitchen',
    label: 'Kitchen',
    icon: ChefHat,
    perm: Perm.KotUpdate,
    section: 'Service',
    pos: true,
  },
  {
    id: 'reservations',
    to: '/reservations',
    label: 'Reservations',
    icon: CalendarClock,
    perm: Perm.ReservationManage,
    section: 'Service',
  },
  { id: 'billing', to: '/billing', label: 'Billing', icon: Wallet, perm: Perm.BillCreate, section: 'Money', pos: true },
  { id: 'bills', to: '/bills', label: 'Bills', icon: ReceiptText, perm: Perm.BillPrint, section: 'Money' },
  { id: 'shifts', to: '/shifts', label: 'Shifts', icon: Timer, perm: Perm.ShiftManage, section: 'Money' },
  { id: 'customers', to: '/customers', label: 'Customers', icon: Users, perm: Perm.CustomerView, section: 'Money' },
  { id: 'menu', to: '/menu', label: 'Menu', icon: BookOpen, perm: Perm.MenuManage, section: 'Back office' },
  {
    id: 'inventory',
    to: '/inventory',
    label: 'Inventory',
    icon: Package,
    perm: Perm.StockView,
    section: 'Back office',
  },
  {
    id: 'purchasing',
    to: '/purchasing/orders',
    label: 'Purchasing',
    icon: Truck,
    perm: Perm.PurchaseManage,
    section: 'Back office',
    match: '/purchasing',
  },
  // /reports opens the first report of the (customisable) report list
  {
    id: 'reports',
    to: '/reports',
    label: 'Reports',
    icon: BarChart3,
    perm: Perm.ReportView,
    section: 'Back office',
    match: '/reports',
  },
  // can never be hidden (LOCKED_NAV_KEYS): it is the way back to the navigation editor
  {
    id: 'settings',
    to: '/settings',
    label: 'Settings',
    icon: Settings,
    perm: SETTINGS_PERMS,
    section: 'Back office',
    match: '/settings',
  },
];

/** Whether the user's permissions show the entry. Hiding an entry in the layout never grants access. */
export const canSeeNav = (item: Pick<NavItem, 'perm'>, perms: readonly string[]) =>
  typeof item.perm === 'string' ? perms.includes(item.perm) : item.perm.some((p) => perms.includes(p));

export type ShownNavItem = LaidOutNavItem<NavItem>;

/** The entries the user may open, in the saved layout's order with its names and sections. */
export function navFor(perms: readonly string[], nav?: readonly NavEntryDto[]): ShownNavItem[] {
  return applyNavLayout(NAV_ITEMS, nav).filter((i) => canSeeNav(i, perms));
}

/** A custom name is shown as typed; a default name is translated. */
export const navLabel = (item: ShownNavItem, t: TFunction) => item.customLabel ?? t(item.label);

/** The current user's navigation; falls back to the defaults while the layout loads or when it is unavailable. */
export function useNav(): ShownNavItem[] {
  const perms = useAuthStore((s) => s.permissions);
  const layout = useLayoutSettings();
  return navFor(perms, layout.data?.nav);
}
