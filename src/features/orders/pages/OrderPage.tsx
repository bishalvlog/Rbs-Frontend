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
import { ErrorState, LoadingState } from '@/shared/components/StatusPages';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/misc';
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
import { ItemNoteDialog, type ItemChoice } from '../components/ItemNoteDialog';
import { MenuGrid } from '../components/MenuGrid';
import { MenuSearch } from '../components/MenuSearch';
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
import { groupProblems, groupsOf, modifierErrorLine } from '../modifiers';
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
  /** Order of the Recent tab, fixed when it is opened so cards do not move while dishes are tapped. */
  const [recentView, setRecentView] = useState<number[]>([]);
  const chooseTab = (id: string) => {
    if (id === 'recent') setRecentView(recent);
    setCategory(id);
  };
  const [noteFor, setNoteFor] = useState<CartLine | null>(null);
  /** An item with add-on groups waiting for its choices before it goes into the cart. */
  const [customising, setCustomising] = useState<MenuItemDto | null>(null);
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
    // Recent goes last, so adding the first dish never shifts the pills or switches the menu shown.
    return recentItems.length ? [...list, { id: 'recent', name: t('Recent'), count: recentItems.length }] : list;
  }, [menu.data, recent, allItems, t]);
  const activeTab =
    category && tabs.some((tab) => tab.id === category)
      ? category
      : (tabs.find((tab) => tab.id !== 'recent')?.id ?? '');

  const visible = useMemo(() => {
    if (activeTab === 'recent')
      return [...recentView, ...recent.filter((id) => !recentView.includes(id))]
        .map((id) => allItems.find((i) => i.menuItemId === id))
        .filter((i): i is MenuItemDto => !!i);
    return (menu.data ?? []).find((c) => String(c.categoryId) === activeTab)?.items ?? [];
  }, [allItems, activeTab, recent, recentView, menu.data]);

  const putInCart = (item: MenuItemDto, choice?: ItemChoice) => {
    cart.add(userId, orderId, {
      menuItemId: item.menuItemId,
      code: item.code,
      name: item.name,
      unitPrice: item.price,
      serviceChargeable: item.isServiceChargeable,
      vatable: item.taxId != null,
      modifiers: choice?.modifiers ?? [],
      note: choice?.note ?? '',
    });
    touchRecent(item.menuItemId);
  };

  /** Adds an item; one with add-on groups opens the customise dialog first. */
  const add = (item: MenuItemDto) => {
    if (!item.isAvailable || !open) return;
    if (groupsOf(item).length) setCustomising(item);
    else putInCart(item);
  };

  const unavailable = (item: MenuItemDto) => notify.warning(t('{{name}} is not available (86)', { name: item.name }));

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
      unavailable(item);
      return false;
    }
    if (!open) return false;
    add(item);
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
    // a line added before its item got a required add-on group (or whose options changed) must be customised first
    const incomplete = lines.find((l) => {
      const item = allItems.find((i) => i.menuItemId === l.menuItemId);
      return item && groupProblems(groupsOf(item), new Set(l.modifiers.map((m) => m.modifierId))).length > 0;
    });
    if (incomplete) {
      notify.warning(t('Choose the add-ons for {{name}} first.', { name: incomplete.name }));
      return setNoteFor(incomplete);
    }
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
      // 400 with Items[i].ModifierIds: reopen that line's add-ons
      const bad = modifierErrorLine(e);
      const line = bad ? lines[bad.index] : undefined;
      if (bad && line) {
        notify.warning(t('Check the add-ons for {{name}}', { name: line.name }), bad.message || undefined);
        setNoteFor(line);
      } else showProblem(e);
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
  // quantity of each dish on this ticket, for the badge on its card
  const ticketQty = new Map<number, number>();
  for (const l of [...liveItems(o), ...lines])
    ticketQty.set(
      l.menuItemId,
      dec(ticketQty.get(l.menuItemId) ?? 0)
        .plus(l.quantity)
        .toNumber(),
    );

  // unsent quantity of each dish: only these can be taken off from the card (sent ones are voided from the ticket)
  const unsentQty = new Map<number, number>();
  for (const l of lines)
    unsentQty.set(
      l.menuItemId,
      dec(unsentQty.get(l.menuItemId) ?? 0)
        .plus(l.quantity)
        .toNumber(),
    );
  const takeOne = (item: MenuItemDto) => {
    const line = lines.findLast((l) => l.menuItemId === item.menuItemId);
    if (line) cart.setQuantity(userId, orderId, line.clientLineId, line.quantity - 1);
  };

  const cartActions = (
    <>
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
        <Button
          variant="danger-outline"
          disabled={!open || o.items.some((i) => i.status !== 'Pending' && i.status !== 'Void')}
          onClick={() => setCancelling(true)}
        >
          <XCircle />
          {t('Cancel order')}
        </Button>
      </div>
      <div className="flex gap-2">
        <Button
          variant="dark"
          size="xl"
          className="flex-1"
          onClick={() => void send()}
          disabled={!canSend || !open}
          loading={sendKot.isPending}
        >
          <Send />
          {t('Send KOT')}
          {lines.length > 0 && ` (${formatQty(totalQuantity(lines))})`}
        </Button>
        {canBill && (
          <Button
            size="xl"
            className="flex-1"
            disabled={!open || !online || sendKot.isPending}
            loading={generateBill.isPending}
            onClick={() => void makeBill()}
            title="F4"
          >
            <ReceiptText />
            {t('Generate bill')}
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
      header={
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-muted text-[13px]">{t('Ticket #{{no}}', { no: o.orderNo })}</p>
            <h2 className="font-display truncate text-[22px] font-semibold">
              {o.tableNo ? t('Table {{no}}', { no: o.tableNo }) : (o.customerName ?? t(o.orderType))}
            </h2>
          </div>
          <Badge tone="success" className="shrink-0 py-1.5">
            {t(o.orderType)}
            {o.tableNo && ` · ${o.guestCount === 1 ? t('1 guest') : t('{{n}} guests', { n: o.guestCount })}`}
          </Badge>
        </div>
      }
    />
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="border-divider flex flex-wrap items-center gap-3 border-b bg-white px-4 py-2.5">
        <Button asChild variant="ghost" size="icon">
          <Link
            to={o.tableNo ? '/tables' : '/orders/new'}
            aria-label={o.tableNo ? t('Back to tables') : t('Back to orders')}
          >
            <ArrowLeft />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="font-display truncate text-xl font-semibold">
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
        <div className="bg-warning-tint text-warning flex items-center gap-2 px-4 py-2 text-sm" role="status">
          <AlertTriangle className="size-4 shrink-0" aria-hidden />
          {t('Another user left {{count}} unsent lines on this order on this device. They were not sent.', {
            count: others.reduce((s, c) => s + c.lines.length, 0),
          })}
          <Button size="sm" variant="danger-outline" onClick={() => setDiscarding(true)}>
            {t('Discard them')}
          </Button>
        </div>
      )}
      {!open && (
        <p className="bg-primary-tint text-primary-ink px-4 py-2 text-sm">
          {t('This order is {{status}} and cannot be changed.', { status: t(o.status) })}
        </p>
      )}
      <div className="pos:grid-cols-[minmax(0,1fr)_400px] tablet:grid-cols-[minmax(0,1fr)_340px] grid min-h-0 flex-1 gap-0">
        <section aria-label={t('Menu')} className="tablet:p-6 min-h-0 space-y-4 overflow-y-auto p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted text-sm">{t('Tap a dish to add it to the ticket')}</p>
            <div className="pos:max-w-sm min-w-60 flex-1">
              <MenuSearch
                categories={menu.data ?? []}
                onAdd={add}
                onUnavailable={unavailable}
                onEnter={addByCode}
                disabled={!open}
              />
            </div>
          </div>
          <CategoryTabs tabs={tabs} value={activeTab} onChange={chooseTab} />
          <MenuGrid
            items={visible}
            onAdd={add}
            onLongPress={canManageMenu ? setEightySix : undefined}
            inCart={ticketQty}
            unsent={open ? unsentQty : undefined}
            onRemove={takeOne}
          />
        </section>
        <aside
          aria-label={t('Current ticket')}
          className="border-divider tablet:block hidden min-h-0 border-l bg-white"
        >
          {panel}
        </aside>
      </div>
      <div className="border-divider tablet:hidden sticky bottom-0 border-t bg-white p-3">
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
          basePrice={noteFor.unitPrice}
          quantity={noteFor.quantity}
          groups={groupsOf(allItems.find((i) => i.menuItemId === noteFor.menuItemId) ?? {})}
          modifiers={noteFor.modifiers ?? []}
          value={noteFor.note}
          onSave={(c) => cart.customise(userId, orderId, noteFor.clientLineId, c.modifiers, c.note)}
          onClose={() => setNoteFor(null)}
        />
      )}
      {customising && (
        <ItemNoteDialog
          mode="add"
          name={customising.name}
          basePrice={customising.price}
          groups={groupsOf(customising)}
          value=""
          onSave={(c) => putInCart(customising, c)}
          onClose={() => setCustomising(null)}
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
