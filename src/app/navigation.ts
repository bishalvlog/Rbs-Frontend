import {
  BarChart3,
  BookOpen,
  CalendarClock,
  ChefHat,
  ClipboardList,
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
import { ADMIN_LINKS } from '@/features/admin';
import { Perm } from '@/shared/constants/permissions';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  perm: string;
  /** Section heading in the sidebar. */
  section: 'Service' | 'Money' | 'Back office';
  /** Shown in the bottom tab bar on POS tablets. */
  pos?: boolean;
}

/** Sidebar entries in the order of the frontend design's route table; each is shown only with its permission. */
export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, perm: Perm.ReportView, section: 'Service' },
  { to: '/tables', label: 'Tables', icon: LayoutGrid, perm: Perm.TableView, section: 'Service', pos: true },
  { to: '/orders/new', label: 'Takeaway & delivery', icon: ShoppingBag, perm: Perm.OrderCreate, section: 'Service', pos: true },
  { to: '/kitchen', label: 'Kitchen', icon: ChefHat, perm: Perm.KotUpdate, section: 'Service', pos: true },
  { to: '/reservations', label: 'Reservations', icon: CalendarClock, perm: Perm.ReservationManage, section: 'Service' },
  { to: '/billing', label: 'Billing', icon: Wallet, perm: Perm.BillCreate, section: 'Money', pos: true },
  { to: '/bills', label: 'Bills', icon: ReceiptText, perm: Perm.BillPrint, section: 'Money' },
  { to: '/shifts', label: 'Shifts', icon: Timer, perm: Perm.ShiftManage, section: 'Money' },
  { to: '/customers', label: 'Customers', icon: Users, perm: Perm.CustomerView, section: 'Money' },
  { to: '/menu', label: 'Menu', icon: BookOpen, perm: Perm.MenuManage, section: 'Back office' },
  { to: '/inventory', label: 'Inventory', icon: Package, perm: Perm.StockView, section: 'Back office' },
  { to: '/purchasing/orders', label: 'Purchasing', icon: Truck, perm: Perm.PurchaseManage, section: 'Back office' },
  { to: '/reports/daily-sales', label: 'Reports', icon: BarChart3, perm: Perm.ReportView, section: 'Back office' },
];

/** The admin entry points at the first admin screen the user may open. */
export function adminEntry(perms: string[]): NavItem | null {
  const first = ADMIN_LINKS.find((l) => perms.includes(l.perm));
  return first ? { to: first.to, label: 'Administration', icon: first.to === '/admin/audit' ? ClipboardList : Settings, perm: first.perm, section: 'Back office' } : null;
}

export function navFor(perms: string[]): NavItem[] {
  const admin = adminEntry(perms);
  return [...NAV_ITEMS.filter((i) => perms.includes(i.perm)), ...(admin ? [admin] : [])];
}
