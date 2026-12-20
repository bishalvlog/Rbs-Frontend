import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { get, set } from 'idb-keyval';
import { useHubFallback } from '@/api/polling';
import { isProblem } from '@/api/problem';
import { qk } from '@/api/queryKeys';
import type { MenuCategoryDto, OrderDto, OrderItemDto } from '@/api/types';
import { enqueue } from '@/shared/lib/offlineQueue';
import { withOverride } from '@/shared/lib/override';
import { useAuthStore } from '@/stores/authStore';
import type { CartLine } from '@/stores/cartStore';
import { ordersApi } from './api';
import { lineAmount, modifiersTotal } from './cartTotals';

/** The offline menu copy is kept per outlet: menus and prices differ between outlets. */
export const menuCacheKey = (outletId: number | null | undefined) => `rbs-menu-cache:${outletId ?? 'none'}`;

/** Menu for the POS: cached 10 minutes (NFR-PERF-04) and kept in IndexedDB so an offline start still shows it. */
export function useMenu() {
  return useQuery({
    queryKey: qk.menu.categories(),
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { outletId, user } = useAuthStore.getState();
      const cacheKey = menuCacheKey(outletId ?? user?.outletId);
      try {
        const menu = await ordersApi.menu();
        void set(cacheKey, menu);
        return menu;
      } catch (e) {
        const cached = await get<MenuCategoryDto[]>(cacheKey);
        if (cached && isProblem(e) && e.network) return cached;
        throw e;
      }
    },
  });
}

export const useOrder = (id: number) =>
  useQuery({ queryKey: qk.orders.detail(id), queryFn: () => ordersApi.get(id), enabled: id > 0 });

/**
 * Order lists: changes to dine-in and takeaway orders raise TableStatusChanged, which refreshes these lists, so the
 * 30-second poll runs only while the tables hub is down. A new takeaway order is not pushed (OrderService.OpenAsync
 * notifies only when there is a table), so a 2-minute safety poll stays on while live.
 */
export function useOrders(filter: { status?: string; type?: string }) {
  const live = useHubFallback('tables', 30_000, 2 * 60_000);
  return useQuery({ queryKey: qk.orders.list(filter), queryFn: () => ordersApi.list(filter), ...live });
}

const pendingFromCart = (lines: CartLine[], order: OrderDto): OrderItemDto[] =>
  lines.map((l, i) => ({
    orderItemId: -(i + 1),
    menuItemId: l.menuItemId,
    code: l.code,
    name: l.name,
    kitchenStationCode: '',
    quantity: l.quantity,
    unitPrice: l.unitPrice,
    modifiers: l.modifiers,
    modifiersTotal: modifiersTotal(l.modifiers).toNumber(),
    lineTotal: lineAmount(l).toNumber(),
    specialInstructions: l.note || null,
    status: 'Sent',
    isServiceChargeable: l.serviceChargeable,
    taxId: l.vatable ? 1 : null,
    billedQuantity: 0,
    kotId: null,
    kotNo: order.orderNo,
    voidReason: null,
  }));

export interface SendResult {
  queued: boolean;
  order?: OrderDto;
}

/**
 * Send KOT (FR-ORD-03/04): posts the cart lines, then asks the API to split pending lines into KOTs per station.
 * Optimistic: lines show as sent at once and roll back on error. Offline: both steps go to the IndexedDB queue.
 * `onItemsAdded` runs as soon as the lines are on the order, even if the KOT step then fails: the caller must take
 * them out of the cart, because the server ignores a resend with the same client line ids (a changed quantity would be lost).
 */
export function useSendKot(orderId: number, onItemsAdded?: (lines: CartLine[]) => void) {
  const qc = useQueryClient();
  return useMutation<SendResult, unknown, CartLine[], { prev?: OrderDto }>({
    mutationFn: async (lines) => {
      const items = lines.map((l) => ({
        menuItemId: l.menuItemId,
        quantity: l.quantity,
        specialInstructions: l.note || null,
        clientLineId: l.clientLineId,
        modifierIds: (l.modifiers ?? []).map((m) => m.modifierId),
      }));
      let added = false;
      try {
        if (items.length) {
          await ordersApi.addItems(orderId, items);
          added = true;
          onItemsAdded?.(lines);
        }
        return { queued: false, order: await ordersApi.sendKot(orderId) };
      } catch (e) {
        if (isProblem(e) && e.network) {
          if (items.length && !added) await enqueue({ kind: 'addItems', orderId, body: { items } });
          await enqueue({ kind: 'sendKot', orderId });
          return { queued: true };
        }
        throw e;
      }
    },
    onMutate: async (lines) => {
      await qc.cancelQueries({ queryKey: qk.orders.detail(orderId) });
      const prev = qc.getQueryData<OrderDto>(qk.orders.detail(orderId));
      qc.setQueryData<OrderDto>(
        qk.orders.detail(orderId),
        (o) =>
          o && {
            ...o,
            items: [
              ...o.items.map((i) => (i.status === 'Pending' ? { ...i, status: 'Sent' as const } : i)),
              ...pendingFromCart(lines, o),
            ],
          },
      );
      return { prev };
    },
    onError: (_e, _v, ctx) => qc.setQueryData(qk.orders.detail(orderId), ctx?.prev),
    onSuccess: (res) => {
      if (res.order) qc.setQueryData(qk.orders.detail(orderId), res.order);
    },
    onSettled: (res) => {
      if (!res?.queued) {
        void qc.invalidateQueries({ queryKey: qk.orders.detail(orderId) });
        void qc.invalidateQueries({ queryKey: qk.tables.all });
      }
    },
  });
}

/** Voids a line: pending lines need nothing more; sent lines need a reason and order.void or a manager PIN (FR-ORD-06). */
export function useVoidItem(orderId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ itemId, reason }: { itemId: number; reason: string | null }) =>
      withOverride((h) => ordersApi.voidItem(orderId, itemId, reason, h)),
    onSuccess: (order) => {
      qc.setQueryData(qk.orders.detail(orderId), order);
      void qc.invalidateQueries({ queryKey: qk.tables.all });
    },
  });
}

export function useRequestBill(orderId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => ordersApi.requestBill(orderId),
    onSuccess: (order) => {
      qc.setQueryData(qk.orders.detail(orderId), order);
      void qc.invalidateQueries({ queryKey: qk.tables.all });
      // the lists only: the detail was just set from the response
      void qc.invalidateQueries({ queryKey: [...qk.orders.all, 'list'] });
    },
  });
}

/** Never optimistic: the invoice number and totals come from the server. */
export function useGenerateSingleBill(orderId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (rowVersion: string) => ordersApi.generateBill(orderId, rowVersion),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: [...qk.orders.all, 'list'] });
      void qc.invalidateQueries({ queryKey: qk.orders.detail(orderId) });
      void qc.invalidateQueries({ queryKey: [...qk.bills.all, 'list'] });
      void qc.invalidateQueries({ queryKey: qk.tables.all });
    },
  });
}

export function useCancelOrder(orderId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) => ordersApi.cancel(orderId, reason),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...qk.orders.all, 'list'] });
      void qc.invalidateQueries({ queryKey: qk.orders.detail(orderId) });
      void qc.invalidateQueries({ queryKey: qk.tables.all });
    },
  });
}

export function useOpenOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ordersApi.open,
    onSuccess: () => qc.invalidateQueries({ queryKey: [...qk.orders.all, 'list'] }),
  });
}

/** "86" an item from the POS (FR-MNU-02); every POS greys it out through MenuItemAvailabilityChanged. */
export function useToggleAvailability() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ menuItemId, isAvailable }: { menuItemId: number; isAvailable: boolean }) =>
      ordersApi.setAvailability(menuItemId, isAvailable),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.menu.all }),
  });
}
