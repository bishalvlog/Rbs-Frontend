import type { MeDto } from '@/api/types';

/** Home screen per role (frontend design, "Users and their home screens"); custom roles fall back by permission. */
export function homePath(user: Pick<MeDto, 'role' | 'permissions'>): string {
  const byRole: Record<string, string> = {
    Admin: '/',
    Manager: '/',
    Cashier: '/billing',
    Waiter: '/tables',
    Kitchen: '/kitchen',
    Storekeeper: '/inventory',
  };
  const home = byRole[user.role];
  if (home) return home;
  const p = new Set(user.permissions);
  if (p.has('report.view')) return '/';
  if (p.has('bill.create')) return '/billing';
  if (p.has('table.view')) return '/tables';
  if (p.has('kot.update')) return '/kitchen';
  if (p.has('stock.view')) return '/inventory';
  return '/profile';
}
