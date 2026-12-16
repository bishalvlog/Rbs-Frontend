import { AlertTriangle, ArrowLeft, BellRing, ReceiptText, Send, ShoppingCart, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import { useShallow } from 'zustand/react/shallow';
import type { MenuItemDto, OrderItemDto } from '@/api/types';
import { Can, usePerm } from '@/shared/components/Can';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { Money } from '@/shared/components/Money';
import { notify, showProblem } from '@/shared/components/ProblemToast';
import { SearchBox } from '@/shared/components/SearchBox';
import { ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Button } from '@/shared/components/ui/button';
import { Dialog, DialogContent } from '@/shared/components/ui/dialog';
import { Perm } from '@/shared/constants/permissions';
import { useHotkeys, useSingleFlight } from '@/shared/hooks';
import { useOutletSettings } from '@/shared/hooks/useOutletSettings';
import { dec } from '@/shared/lib/decimal';
import { formatQty } from '@/shared/lib/money';
import { useAuthStore } from '@/stores/authStore';
import { cartKey, useCartStore, type CartLine } from '@/stores/cartStore';
import { useOfflineStore } from '@/stores/offlineStore';
import { estimateCart, lineAmount, liveItems, totalQuantity } from '../cartTotals';
import { CartPanel } from '../components/CartPanel';
import { CategoryTabs, type CategoryTab } from '../components/CategoryTabs';
import { ItemNoteDialog } from '../components/ItemNoteDialog';
import { MenuGrid } from '../components/MenuGrid';
import {
  useCancelOrder,
  useGenerateSingleBill,
  useMenu,
  useOrder,
  useRequestBill,
  useSendKot,
  useToggleAvailability,
  useVoidItem,
} from '../hooks';
import { usePosStore } from '../posStore';
import { cartProblem } from '../schemas';

const EMPTY: CartLine[] = [];

/** Order taking (FR-ORD-01 to 06): categories, menu grid and cart; on phones the cart is a bottom sheet. */
export function Component() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const orderId = Number(useParams().orderId);
  const userId = useAuthStore((s) => s.user!.userId);
  const order = useOrder(orderId);
  const menu = useMenu();
  const settings = useOutletSettings();
  const online = useOfflineStore((s) => s.online);
  const canBill = usePerm(Perm.BillCreate);
  const canManageMenu = usePerm(Perm.MenuManage);

  const key = cartKey(userId, orderId);
  const lines = useCartStore((s) => s.carts[key]?.lines ?? EMPTY);
  // useShallow: othersFor builds a new array each call; comparing its items keeps the snapshot stable.
  const others = useCartStore(useShallow((s) => s.othersFor(userId, orderId)));
  const cart = useCartStore();
  const recent = usePosStore((s) => s.recent);
  const touchRecent = usePosStore((s) => s.touch);

  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [noteFor, setNoteFor] = useState<CartLine | null>(null);
  const [voiding, setVoiding] = useState<OrderItemDto | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [eightySix, setEightySix] = useState<MenuItemDto | null>(null);
  const [discarding, setDiscarding] = useState(false);

  // lines leave the cart once they are on the order, even if the KOT step then fails (QA-13)
  const sendKot = useSendKot(orderId, (sent) =>
    cart.removeLines(
      userId,
      orderId,
      sent.map((l) => l.clientLineId),
    ),
  );
  const voidItem = useVoidItem(orderId);
  const requestBill = useRequestBill(orderId);
  const generateBill = useGenerateSingleBill(orderId);
  const cancelOrder = useCancelOrder(orderId);
  const toggle = useToggleAvailability();

  const allItems = useMemo(() => (menu.data ?? []).flatMap((c) => (c.isActive ? c.items : [])), [menu.data]);
  const tabs: CategoryTab[] = useMemo(() => {
    const list = (menu.data ?? [])
      .filter((c) => c.isActive && c.items.length)
      .map((c) => ({ id: String(c.categoryId), name: c.name, count: c.items.length }));
    const recentItems = recent.filter((id) => allItems.some((i) => i.menuItemId === id));
    return recentItems.length ? [{ id: 'recent', name: t('Recent'), count: recentItems.length }, ...list] : list;
  }, [menu.data, recent, allItems, t]);
  const activeTab = category || tabs[0]?.id || '';

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q)
      return allItems.filter(
        (i) => i.code.toLowerCase() === q || i.name.toLowerCase().includes(q) || i.code.toLowerCase().startsWith(q),
      );
    if (activeTab === 'recent')
      return recent.map((id) => allItems.find((i) => i.menuItemId === id)).filter((i): i is MenuItemDto => !!i);
    return (menu.data ?? []).find((c) => String(c.categoryId) === activeTab)?.items ?? [];
  }, [search, allItems, activeTab, recent, menu.data]);

  const add = (item: MenuItemDto) => {
    if (!item.isAvailable) return;
    cart.add(userId, orderId, {
      menuItemId: item.menuItemId,
      code: item.code,
      name: item.name,
      unitPrice: item.price,
      serviceChargeable: item.isServiceChargeable,
      vatable: item.taxId != null,
    });
    touchRecent(item.menuItemId);
  };

  /** Typing an exact item code and pressing Enter adds it (FR-ORD-01). Returns true when the item was added. */
  const addByCode = (text: string) => {
    const code = text.trim();
    if (!code) return false;
    const item = allItems.find((i) => i.code.toLowerCase() === code.toLowerCase());
    if (!item) {
      notify.warning(t('No menu item has the code {{code}}', { code }));
      return false;
    }
    if (!item.isAvailable) {
      notify.warning(t('{{name}} is not available (86)', { name: item.name }));
      return false;
    }
    if (!open) return false;
    add(item);
    setSearch('');
    return true;
  };

  const o = order.data;
  const hasPending = !!o?.items.some((i) => i.status === 'Pending');
  const canSend = lines.length > 0 || hasPending;
  const open = o?.status === 'Open';

  const once = useSingleFlight();

  const send = async () => {
    if (sendKot.isPending) return;
    const problem = cartProblem(lines);
    if (problem) return notify.warning(t(problem));
    try {
      const res = await sendKot.mutateAsync(lines);
      // only the lines that were sent: a line added while the request ran stays in the cart
      cart.removeLines(
        userId,
        orderId,
        lines.map((l) => l.clientLineId),
      );
      setSheetOpen(false);
      if (res.queued) notify.warning(t('Saved offline'), t('The KOT will be sent when the connection returns.'));
      else notify.success(t('KOT sent'));
    } catch (e) {
      showProblem(e);
    }
  };

  // F4 can repeat before the pending state renders: one bill request per press, and none when nothing can be billed
  const makeBill = () =>
    once(async () => {
      if (!o || !canBill || !open || sendKot.isPending || generateBill.isPending) return;
      if (lines.length || hasPending) return notify.warning(t('Send or remove the unsent items first.'));
      if (!o.items.some((i) => i.status !== 'Void' && i.quantity > i.billedQuantity))
        return notify.warning(t('There is nothing left to bill on this order.'));
      try {
        const bills = await generateBill.mutateAsync(o.rowVersion);
        navigate(`/billing/${bills[0]!.billId}`);
      } catch (e) {
        showProblem(e);
      }
    });

  useHotkeys({ F4: () => void makeBill(), Escape: () => setSheetOpen(false) });

  if (order.isLoading || menu.isLoading) return <LoadingState rows={8} />;
  if (order.error || !o) return <ErrorState problem={order.error} onRetry={() => void order.refetch()} />;

  const rates = settings.data
    ? { serviceChargePct: settings.data.serviceChargeRate, vatPct: settings.data.vatRate }
    : null;
  // the phone cart button shows the same estimate and the same quantity count as the cart panel and Send KOT (PM-11)
  const cartTotal = rates
    ? estimateCart(o, lines, rates).grandTotal
    : [...liveItems(o).map((i) => dec(i.lineTotal)), ...lines.map(lineAmount)].reduce((s, v) => s.plus(v), dec(0));
  const cartQty = totalQuantity([...liveItems(o), ...lines]);

  const cartActions = (
    <>
      <Button size="lg" onClick={() => void send()} disabled={!canSend || !open} loading={sendKot.isPending}>
        <Send />
        {t('Send KOT')}
        {lines.length > 0 && ` (${formatQty(totalQuantity(lines))})`}
      </Button>
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="secondary"
          disabled={!open || !online || !!o.billRequestedAt || sendKot.isPending || lines.length > 0}
          title={lines.length > 0 ? t('Send or remove the unsent items first.') : undefined}
          loading={requestBill.isPending}
          onClick={() =>
            requestBill.mutate(undefined, {
              onSuccess: () => notify.success(t('Bill requested')),
              onError: (e) => showProblem(e),
            })
          }
        >
          <BellRing />
          {o.billRequestedAt ? t('Bill requested') : t('Request bill')}
        </Button>
        {canBill ? (
          <Button
            variant="secondary"
            disabled={!open || !online || sendKot.isPending}
            loading={generateBill.isPending}
            onClick={() => void makeBill()}
            title="F4"
          >
            <ReceiptText />
            {t('Generate bill')}
          </Button>
        ) : (
          <Button
            variant="danger-outline"
            disabled={!open || o.items.some((i) => i.status !== 'Pending' && i.status !== 'Void')}
            onClick={() => setCancelling(true)}
          >
            <XCircle />
            {t('Cancel order')}
          </Button>
        )}
      </div>
    </>
  );

  const panel = (
    <CartPanel
      order={o}
      lines={lines}
      rates={rates}
      onQuantity={(l, q) => cart.setQuantity(userId, orderId, l.clientLineId, q)}
      onNote={setNoteFor}
      onRemove={(l) => cart.remove(userId, orderId, l.clientLineId)}
      onVoid={setVoiding}
      actions={cartActions}
    />
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="border-border flex flex-wrap items-center gap-3 border-b bg-white px-4 py-2">
        <Button asChild variant="ghost" size="icon">
          <Link
            to={o.tableNo ? '/tables' : '/orders/new'}
            aria-label={o.tableNo ? t('Back to tables') : t('Back to orders')}
          >
            <ArrowLeft />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-semibold">
            {o.tableNo ? t('Table {{no}}', { no: o.tableNo }) : t(o.orderType)} · #{o.orderNo}
          </h1>
          <p className="text-muted text-xs">
            {o.tableNo && (o.guestCount === 1 ? t('1 guest') : t('{{n}} guests', { n: o.guestCount }))}
            {o.tableNo && o.waiterName && ' · '}
            {o.waiterName}
            {o.customerName && ` · ${o.customerName}`}
          </p>
        </div>
        <StatusBadge status={o.status} />
        {o.bills.length > 0 && (
          <Button asChild size="sm" variant="secondary">
            <Link to={`/billing/${o.bills[0]!.billId}`}>{t('Open bill')}</Link>
          </Button>
        )}
      </header>
      {others.length > 0 && (
        <div className="flex items-center gap-2 bg-amber-50 px-4 py-2 text-sm text-amber-900" role="status">
          <AlertTriangle className="size-4 shrink-0" aria-hidden />
          {t('Another user left {{count}} unsent lines on this order on this device. They were not sent.', {
            count: others.reduce((s, c) => s + c.lines.length, 0),
          })}
          <Button size="sm" variant="ghost" onClick={() => setDiscarding(true)}>
            {t('Discard them')}
          </Button>
        </div>
      )}
      {!open && (
        <p className="bg-primary-tint text-primary px-4 py-2 text-sm">
          {t('This order is {{status}} and cannot be changed.', { status: t(o.status) })}
        </p>
      )}
      <div className="pos:grid-cols-[200px_minmax(0,1fr)_380px] tablet:grid-cols-[minmax(0,1fr)_340px] grid min-h-0 flex-1 gap-0">
        <aside className="border-border bg-canvas tablet:col-span-2 pos:col-span-1 pos:border-r pos:border-b-0 border-b p-3">
          <CategoryTabs
            tabs={tabs}
            value={activeTab}
            onChange={(id) => {
              setCategory(id);
              setSearch('');
            }}
          />
        </aside>
        <section aria-label={t('Menu')} className="min-h-0 space-y-3 overflow-y-auto p-3">
          <SearchBox
            value={search}
            onChange={setSearch}
            onEnter={addByCode}
            placeholder={t('Search menu or type an item code')}
          />
          <MenuGrid
            items={visible}
            onAdd={open ? add : () => undefined}
            onLongPress={canManageMenu ? setEightySix : undefined}
          />
        </section>
        <aside className="border-border tablet:block hidden min-h-0 border-l bg-white">{panel}</aside>
      </div>
      <div className="border-border tablet:hidden sticky bottom-0 border-t bg-white p-3">
        <Button size="lg" className="w-full" onClick={() => setSheetOpen(true)}>
          <ShoppingCart />
          {t('Cart')} ({formatQty(cartQty)})
          <Money value={cartTotal} className="ml-auto" />
        </Button>
      </div>
      <Dialog open={sheetOpen} onOpenChange={setSheetOpen}>
        <DialogContent sheet size="md" title={t('Cart')} className="h-[85dvh]">
          {panel}
        </DialogContent>
      </Dialog>

      {noteFor && (
        <ItemNoteDialog
          name={noteFor.name}
          value={noteFor.note}
          onSave={(n) => cart.setNote(userId, orderId, noteFor.clientLineId, n)}
          onClose={() => setNoteFor(null)}
        />
      )}

      <ConfirmDialog
        open={!!voiding}
        onOpenChange={(v) => !v && setVoiding(null)}
        title={
          voiding?.status === 'Pending'
            ? t('Remove {{name}}?', { name: voiding?.name })
            : t('Void {{name}}?', { name: voiding?.name })
        }
        description={
          voiding?.status === 'Pending'
            ? t('It was not sent to the kitchen yet.')
            : t('The kitchen gets a cancellation KOT. A manager PIN may be needed.')
        }
        confirmLabel={voiding?.status === 'Pending' ? t('Remove') : t('Void item')}
        danger
        requireReason={voiding?.status !== 'Pending'}
        onConfirm={async (reason) => {
          try {
            await voidItem.mutateAsync({ itemId: voiding!.orderItemId, reason: reason || null });
            notify.success(t('Item voided'));
          } catch (e) {
            showProblem(e);
            throw e;
          }
        }}
      />
      <ConfirmDialog
        open={discarding}
        onOpenChange={setDiscarding}
        title={t("Discard the other user's unsent lines?")}
        description={t('They were never sent to the kitchen and cannot be recovered.')}
        confirmLabel={t('Discard them')}
        danger
        onConfirm={() => others.forEach((c) => cart.clear(c.userId, c.orderId))}
      />
      <ConfirmDialog
        open={cancelling}
        onOpenChange={setCancelling}
        title={t('Cancel this order?')}
        description={t('Only orders with nothing sent to the kitchen can be cancelled.')}
        confirmLabel={t('Cancel order')}
        danger
        requireReason
        onConfirm={async (reason) => {
          try {
            await cancelOrder.mutateAsync(reason);
            cart.clear(userId, orderId);
            navigate('/tables');
          } catch (e) {
            showProblem(e);
            throw e;
          }
        }}
      />
      <Can perm={Perm.MenuManage}>
        <ConfirmDialog
          open={!!eightySix}
          onOpenChange={(v) => !v && setEightySix(null)}
          title={
            eightySix?.isAvailable
              ? t('Mark {{name}} as sold out (86)?', { name: eightySix?.name })
              : t('Make {{name}} available again?', { name: eightySix?.name })
          }
          confirmLabel={eightySix?.isAvailable ? t('Mark sold out') : t('Make available')}
          onConfirm={async () => {
            try {
              await toggle.mutateAsync({ menuItemId: eightySix!.menuItemId, isAvailable: !eightySix!.isAvailable });
            } catch (e) {
              showProblem(e);
              throw e;
            }
          }}
        />
      </Can>
    </div>
  );
}
