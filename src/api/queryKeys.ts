/** One key factory for every query, so invalidation is never a typo. */
export const qk = {
  me: ['me'] as const,
  tables: { all: ['tables'] as const, list: (outletId: number | null) => ['tables', outletId] as const },
  reservations: { all: ['reservations'] as const, day: (date: string) => ['reservations', date] as const },
  menu: {
    all: ['menu'] as const,
    categories: () => ['menu', 'categories'] as const,
    recipe: (id: number) => ['menu', 'recipe', id] as const,
    /** Add-on groups (admin); under `menu` so menu mutations refresh them too. */
    modifierGroups: () => ['menu', 'modifier-groups'] as const,
  },
  orders: {
    all: ['orders'] as const,
    list: (filter: { status?: string; type?: string }) => ['orders', 'list', filter] as const,
    detail: (id: number) => ['orders', 'detail', id] as const,
  },
  kots: { all: ['kots'] as const, board: (station: string) => ['kots', 'board', station] as const },
  /** Every kitchen station (admin). Invalidating it also refreshes `activeStations`. */
  stations: ['kitchen-stations'] as const,
  /** Active stations only (GET /kitchen-stations/active), shared by the KDS and the menu editor. */
  activeStations: ['kitchen-stations', 'active'] as const,
  bills: {
    all: ['bills'] as const,
    list: (filter: Record<string, unknown>) => ['bills', 'list', filter] as const,
    detail: (id: number) => ['bills', 'detail', id] as const,
  },
  shifts: {
    all: ['shifts'] as const,
    current: ['shifts', 'current'] as const,
    list: (f: Record<string, unknown>) => ['shifts', 'list', f] as const,
  },
  customers: {
    all: ['customers'] as const,
    search: (search: string, page: number) => ['customers', 'search', search, page] as const,
    detail: (id: number) => ['customers', 'detail', id] as const,
    history: (id: number) => ['customers', 'history', id] as const,
  },
  inventory: {
    all: ['inventory'] as const,
    items: (f: Record<string, unknown>) => ['inventory', 'items', f] as const,
    transactions: (f: Record<string, unknown>) => ['inventory', 'transactions', f] as const,
  },
  suppliers: ['suppliers'] as const,
  purchaseOrders: {
    all: ['purchase-orders'] as const,
    list: (status?: string) => ['purchase-orders', 'list', status] as const,
    detail: (id: number) => ['purchase-orders', 'detail', id] as const,
  },
  reports: {
    all: ['reports'] as const,
    catalog: ['reports', 'catalog'] as const,
    run: (key: string, f: Record<string, unknown>) => ['reports', key, f] as const,
  },
  dashboard: (date: string) => ['dashboard', date] as const,
  settings: ['settings', 'outlet'] as const,
  /** Navigation menu and report-list layout (GET /settings/layout). */
  layoutSettings: ['settings', 'layout'] as const,
  taxes: ['taxes'] as const,
  discounts: (activeOnly: boolean) => ['discounts', activeOnly] as const,
  printers: ['printers'] as const,
  users: ['users'] as const,
  roles: ['roles'] as const,
  permissions: ['permissions'] as const,
  staff: ['staff'] as const,
  auditLogs: (f: Record<string, unknown>) => ['audit-logs', f] as const,
  auditFacets: ['audit-logs', 'facets'] as const,
  approvers: (perm: string) => ['approvers', perm] as const,
  pinUsers: ['pin-users'] as const,
};
