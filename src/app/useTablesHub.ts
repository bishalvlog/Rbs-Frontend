import { useQueryClient } from '@tanstack/react-query';
import i18n from '@/i18n';
import { qk } from '@/api/queryKeys';
import { useHub } from '@/api/signalr';
import type { KotDto, MenuCategoryDto } from '@/api/types';
import { notify } from '@/shared/components/ProblemToast';
import { Perm } from '@/shared/constants/permissions';
import { useAuthStore } from '@/stores/authStore';

interface Availability {
  menuItemId: number;
  isAvailable: boolean;
}
interface LowStockPayload {
  name: string;
}
/** TableStatusChanged carries a partial payload; orderId is set when an order changed. */
interface TableChangedPayload {
  orderId?: number | null;
}

/**
 * Outlet-wide live updates over /hubs/tables (design: real-time): table status, item 86, KOT ready for the waiter,
 * low stock. Events carry partial payloads, so most of them refresh the affected queries instead of patching them.
 * The server raises TableStatusChanged for every order, bill and reservation change that moves a table (open, add
 * items, request bill, transfer, merge, cancel, generate bill, pay, void, booking changes), so it also refreshes the
 * order lists, the cashier queue and the bookings: those screens poll only while this hub is down (api/polling.ts).
 * Invalidation refetches only the queries on screen; the rest are just marked stale.
 */
export function useTablesHub(enabled: boolean) {
  const qc = useQueryClient();
  const outletId = useAuthStore((s) => s.outletId);
  const perms = useAuthStore((s) => s.permissions);
  const t = i18n.t.bind(i18n);

  useHub(
    'tables',
    {
      TableStatusChanged: (p: TableChangedPayload | null) => {
        void qc.invalidateQueries({ queryKey: qk.tables.all });
        void qc.invalidateQueries({ queryKey: [...qk.orders.all, 'list'] });
        void qc.invalidateQueries({ queryKey: qk.bills.list({ queue: true }) });
        void qc.invalidateQueries({ queryKey: qk.reservations.all });
        if (p?.orderId) void qc.invalidateQueries({ queryKey: qk.orders.detail(p.orderId) });
      },
      MenuItemAvailabilityChanged: (p: Availability) => {
        qc.setQueryData<MenuCategoryDto[]>(qk.menu.categories(), (cats) =>
          cats?.map((c) => ({
            ...c,
            items: c.items.map((i) => (i.menuItemId === p.menuItemId ? { ...i, isAvailable: p.isAvailable } : i)),
          })),
        );
      },
      KotStatusChanged: (kot: KotDto) => {
        void qc.invalidateQueries({ queryKey: qk.orders.detail(kot.orderId) });
        void qc.invalidateQueries({ queryKey: qk.tables.all });
        if (kot.status === 'Ready' && !kot.isCancellation && perms.includes(Perm.OrderCreate))
          notify.success(
            t('{{kot}} is ready', { kot: kot.kotNo }),
            kot.tableNo ? t('Table {{no}}', { no: kot.tableNo }) : t(kot.orderType),
          );
      },
      KotCancelled: (kot: KotDto) => void qc.invalidateQueries({ queryKey: qk.orders.detail(kot.orderId) }),
      LowStock: (p: LowStockPayload) => {
        void qc.invalidateQueries({ queryKey: qk.inventory.all });
        void qc.invalidateQueries({ queryKey: ['dashboard'] });
        if (perms.includes(Perm.StockView)) notify.warning(t('Low stock: {{name}}', { name: p.name }));
      },
    },
    {
      enabled: enabled && !!outletId,
      query: { outletId: outletId ?? undefined },
      onResync: () => {
        void qc.invalidateQueries({ queryKey: qk.tables.all });
        void qc.invalidateQueries({ queryKey: qk.orders.all });
        void qc.invalidateQueries({ queryKey: qk.bills.list({ queue: true }) });
        void qc.invalidateQueries({ queryKey: qk.reservations.all });
      },
    },
  );
}
