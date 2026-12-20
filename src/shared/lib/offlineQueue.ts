import { createStore, get, update } from 'idb-keyval';
import { api } from '@/api/client';
import { isProblem, type Problem } from '@/api/problem';
import { useAuthStore } from '@/stores/authStore';
import { useOfflineStore } from '@/stores/offlineStore';
import { newId } from './ids';

/**
 * Offline order queue (NFR-AVL-03, gap I12). Only "add items" and "send KOT" on an existing order are queued;
 * bills, payments, voids and refunds always need the server because invoice numbers must have no gaps.
 * Each queued add carries client line ids, so a replay that already reached the server is not applied twice.
 * Each action also records who queued it and for which outlet, so a replay never runs as another user or outlet.
 */
interface Queued {
  id: string;
  createdAt: string;
  /** The signed-in user when the action was queued. Missing on actions queued by older versions: replayed as the current user. */
  userId?: number;
  /** The outlet the action belongs to; sent as X-Outlet-Id on replay. Missing on older actions: the current outlet is used. */
  outletId?: number;
}

export type QueuedAction =
  | (Queued & {
      kind: 'addItems';
      orderId: number;
      body: {
        items: {
          menuItemId: number;
          quantity: number;
          specialInstructions?: string | null;
          clientLineId: string;
          modifierIds?: number[];
        }[];
      };
    })
  | (Queued & { kind: 'sendKot'; orderId: number });

type NewAction = QueuedAction extends infer A ? (A extends QueuedAction ? Omit<A, keyof Queued> : never) : never;

const store = createStore('rbs-offline', 'queue');
const KEY = 'actions';

async function read(): Promise<QueuedAction[]> {
  return (await get<QueuedAction[]>(KEY, store)) ?? [];
}

/**
 * Every change is one read-modify-write inside a single IndexedDB transaction, so an enqueue that happens
 * while a replay is running can never be overwritten by the replay's older copy of the queue.
 */
async function change(fn: (actions: QueuedAction[]) => QueuedAction[]) {
  let length = 0;
  await update<QueuedAction[]>(
    KEY,
    (actions) => {
      const next = fn(actions ?? []);
      length = next.length;
      return next;
    },
    store,
  );
  useOfflineStore.getState().setQueued(length);
}

export async function enqueue(action: NewAction): Promise<void> {
  const { user, outletId } = useAuthStore.getState();
  const owner = { userId: user?.userId, outletId: outletId ?? user?.outletId };
  await change((actions) => [
    ...actions,
    { ...action, ...owner, id: newId(), createdAt: new Date().toISOString() } as QueuedAction,
  ]);
}

/** Failures where the action itself is fine and should be retried later, not dropped. */
const isRetryable = (p: Problem) =>
  p.network || p.status >= 500 || p.status === 401 || p.status === 408 || p.status === 429;

export async function queuedCount(): Promise<number> {
  const n = (await read()).length;
  useOfflineStore.getState().setQueued(n);
  return n;
}

export async function queuedFor(orderId: number): Promise<QueuedAction[]> {
  return (await read()).filter((a) => a.orderId === orderId);
}

export interface ReplayResult {
  sent: number;
  dropped: { action: QueuedAction; problem: Problem }[];
  /** Set when actions queued by another user were skipped; they stay queued until that user signs in again. */
  heldForUserId?: number;
}

/** The outlet header for a replayed action; none for older actions, so the client adds the current outlet. */
const outletHeader = (a: QueuedAction) =>
  a.outletId != null ? { headers: { 'X-Outlet-Id': String(a.outletId) } } : undefined;

let running: Promise<ReplayResult> | null = null;

/**
 * Sends queued actions in order. Stops at the first network, server, auth (401) or throttling failure and keeps
 * the rest queued; drops only actions the server rejects for good (other 4xx). Actions another user queued are
 * skipped, not sent and not dropped: they wait for that user, while the signed-in user's own actions (and older
 * actions without an owner) still go out, in their queued order.
 */
export function replay(): Promise<ReplayResult> {
  running ??= (async () => {
    const result: ReplayResult = { sent: 0, dropped: [] };
    useOfflineStore.getState().setSyncing(true);
    try {
      for (;;) {
        // re-read every time: actions enqueued meanwhile are picked up, and nothing is written from a stale copy
        const actions = await read();
        const me = useAuthStore.getState().user?.userId;
        const mine = (a: QueuedAction) => a.userId == null || a.userId === me;
        const held = actions.find((a) => !mine(a));
        if (held) result.heldForUserId ??= held.userId;
        const action = actions.find(mine);
        if (!action) break;
        try {
          if (action.kind === 'addItems')
            await api.post(`/orders/${action.orderId}/items`, action.body, outletHeader(action));
          else await api.post(`/orders/${action.orderId}/kot`, undefined, outletHeader(action));
          result.sent++;
        } catch (e) {
          const problem = isProblem(e) ? e : { status: 0, title: 'Unknown error', network: true };
          if (isRetryable(problem)) break;
          result.dropped.push({ action, problem });
        }
        await change((actions) => actions.filter((a) => a.id !== action.id));
      }
    } finally {
      useOfflineStore.getState().setSyncing(false);
      running = null;
    }
    return result;
  })();
  return running;
}
