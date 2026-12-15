import { createStore, get, set } from 'idb-keyval';
import { api } from '@/api/client';
import { isProblem, type Problem } from '@/api/problem';
import { useOfflineStore } from '@/stores/offlineStore';
import { newId } from './ids';

/**
 * Offline order queue (NFR-AVL-03, gap I12). Only "add items" and "send KOT" on an existing order are queued;
 * bills, payments, voids and refunds always need the server because invoice numbers must have no gaps.
 * Each queued add carries client line ids, so a replay that already reached the server is not applied twice.
 */
export type QueuedAction =
  | { id: string; kind: 'addItems'; orderId: number; body: { items: { menuItemId: number; quantity: number; specialInstructions?: string | null; clientLineId: string }[] }; createdAt: string }
  | { id: string; kind: 'sendKot'; orderId: number; createdAt: string };

type NewAction = QueuedAction extends infer A ? (A extends QueuedAction ? Omit<A, 'id' | 'createdAt'> : never) : never;

const store = createStore('rbs-offline', 'queue');
const KEY = 'actions';

async function read(): Promise<QueuedAction[]> {
  return (await get<QueuedAction[]>(KEY, store)) ?? [];
}

async function write(actions: QueuedAction[]) {
  await set(KEY, actions, store);
  useOfflineStore.getState().setQueued(actions.length);
}

export async function enqueue(action: NewAction): Promise<void> {
  const actions = await read();
  actions.push({ ...action, id: newId(), createdAt: new Date().toISOString() } as QueuedAction);
  await write(actions);
}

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
}

let running: Promise<ReplayResult> | null = null;

/** Sends queued actions in order. Stops at the first network failure; drops actions the server rejects (4xx). */
export function replay(): Promise<ReplayResult> {
  running ??= (async () => {
    const result: ReplayResult = { sent: 0, dropped: [] };
    useOfflineStore.getState().setSyncing(true);
    try {
      let actions = await read();
      while (actions.length > 0) {
        const action = actions[0]!;
        try {
          if (action.kind === 'addItems') await api.post(`/orders/${action.orderId}/items`, action.body);
          else await api.post(`/orders/${action.orderId}/kot`);
          result.sent++;
        } catch (e) {
          const problem = isProblem(e) ? e : { status: 0, title: 'Unknown error', network: true };
          if (problem.network || problem.status >= 500) break;
          result.dropped.push({ action, problem });
        }
        actions = actions.slice(1);
        await write(actions);
      }
    } finally {
      useOfflineStore.getState().setSyncing(false);
      running = null;
    }
    return result;
  })();
  return running;
}
