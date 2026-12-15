import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { get, set } from 'idb-keyval';
import { isProblem } from '@/api/problem';
import { qk } from '@/api/queryKeys';
import type { MenuCategoryDto, OrderDto, OrderItemDto } from '@/api/types';
import { enqueue } from '@/shared/lib/offlineQueue';
import { withOverride } from '@/shared/lib/override';
import type { CartLine } from '@/stores/cartStore';
import { ordersApi } from './api';

const MENU_CACHE = 'rbs-menu-cache';

/** Menu for the POS: cached 10 minutes (NFR-PERF-04) and kept in IndexedDB so an offline start still shows it. */
export function useMenu() {
  return useQuery({
    queryKey: qk.menu.categories(),
    staleTime: 10 * 60_000,
    queryFn: async () => {
      try {
        const menu = await ordersApi.menu();
        void set(MENU_CACHE, menu);
        return menu;
      } catch (e) {
        const cached = await get<MenuCategoryDto[]>(MENU_CACHE);
        if (cached && isProblem(e) && e.network) return cached;
        throw e;
      }
    },
  });
}

export const useOrder = (id: number) => useQuery({ queryKey: qk.orders.detail(id), queryFn: () => ordersApi.get(id), enabled: id > 0 });

export const useOrders = (filter: { status?: string; type?: string }) =>
  useQuery({ queryKey: qk.orders.list(filter), queryFn: () => ordersApi.list(filter), refetchInterval: 30_000 });

const pendingFromCart = (lines: CartLine[], order: OrderDto): OrderItemDto[] =>
  lines.map((l, i) => ({
    orderItemId: -(i + 1),
    menuItemId: l.menuItemId,
    code: l.code,
    name: l.name,
    kitchenStationCode: '',
    quantity: l.quantity,
    unitPrice: l.unitPrice,
    lineTotal: l.unitPrice * l.quantity,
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
 */
export function useSendKot(orderId: number) {
  const qc = useQueryClient();
  return useMutation<SendResult, unknown, CartLine[], { prev?: OrderDto }>({
    mutationFn: async (lines) => {
      const items = lines.map((l) => ({ menuItemId: l.menuItemId, quantity: l.quantity, specialInstructions: l.note || null, clientLineId: l.clientLineId }));
      try {
        if (items.length) await ordersApi.addItems(orderId, items);
        return { queued: false, order: await ordersApi.sendKot(orderId) };
      } catch (e) {
        if (isProblem(e) && e.network) {
          if (items.length) await enqueue({ kind: 'addItems', orderId, body: { items } });
          await enqueue({ kind: 'sendKot', orderId });
          return { queued: true };
        }
        throw e;
      }
    },
    onMutate: async (lines) => {
      await qc.cancelQueries({ queryKey: qk.orders.detail(orderId) });
      const prev = qc.getQueryData<OrderDto>(qk.orders.detail(orderId));
      qc.setQueryData<OrderDto>(qk.orders.detail(orderId), (o) =>
        o && { ...o, items: [...o.items.map((i) => (i.status === 'Pending' ? { ...i, status: 'Sent' as const } : i)), ...pendingFromCart(lines, o)] },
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
    mutationFn: ({ itemId, reason }: { itemId: number; reason: string | null }) => withOverride((h) => ordersApi.voidItem(orderId, itemId, reason, h)),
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
      void qc.invalidateQueries({ queryKey: qk.orders.all });
    },
  });
}

/** Never optimistic: the invoice number and totals come from the server. */
export function useGenerateSingleBill(orderId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (rowVersion: string) => ordersApi.generateBill(orderId, rowVersion),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: qk.orders.all });
      void qc.invalidateQueries({ queryKey: qk.tables.all });
    },
  });
}

export function useCancelOrder(orderId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) => ordersApi.cancel(orderId, reason),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.orders.all });
      void qc.invalidateQueries({ queryKey: qk.tables.all });
    },
  });
}

export function useOpenOrder() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ordersApi.open, onSuccess: () => qc.invalidateQueries({ queryKey: qk.orders.all }) });
}

/** "86" an item from the POS (FR-MNU-02); every POS greys it out through MenuItemAvailabilityChanged. */
export function useToggleAvailability() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ menuItemId, isAvailable }: { menuItemId: number; isAvailable: boolean }) => ordersApi.setAvailability(menuItemId, isAvailable),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.menu.all }),
  });
}
