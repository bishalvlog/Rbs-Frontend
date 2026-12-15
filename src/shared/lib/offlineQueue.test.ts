import { http, HttpResponse } from 'msw';
import { useOfflineStore } from '@/stores/offlineStore';
import { apiUrl, server } from '@/test/server';
import { enqueue, queuedCount, queuedFor, replay } from './offlineQueue';

const addItems = (orderId: number, clientLineId = 'line-1') => ({
  kind: 'addItems' as const,
  orderId,
  body: { items: [{ menuItemId: 10, quantity: 1, clientLineId }] },
});

/** Drains whatever an earlier test left behind. */
async function drain() {
  server.use(http.post(apiUrl('/orders/:id/*'), () => HttpResponse.json({}, { status: 422 })));
  await replay();
  server.resetHandlers();
}

describe('offline queue', () => {
  beforeEach(drain);

  it('queues actions per order and counts them', async () => {
    await enqueue(addItems(1));
    await enqueue({ kind: 'sendKot', orderId: 1 });
    await enqueue(addItems(2));
    expect(await queuedCount()).toBe(3);
    expect(useOfflineStore.getState().queued).toBe(3);
    expect((await queuedFor(1)).map((a) => a.kind)).toEqual(['addItems', 'sendKot']);
  });

  it('replays in order with the client line ids', async () => {
    const calls: string[] = [];
    server.use(
      http.post(apiUrl('/orders/:id/items'), async ({ params, request }) => {
        const body = (await request.json()) as { items: { clientLineId: string }[] };
        calls.push(`items ${params.id} ${body.items[0]!.clientLineId}`);
        return HttpResponse.json({});
      }),
      http.post(apiUrl('/orders/:id/kot'), ({ params }) => {
        calls.push(`kot ${params.id}`);
        return HttpResponse.json({});
      }),
    );
    await enqueue(addItems(1, 'abc'));
    await enqueue({ kind: 'sendKot', orderId: 1 });
    const result = await replay();
    expect(calls).toEqual(['items 1 abc', 'kot 1']);
    expect(result).toEqual({ sent: 2, dropped: [] });
    expect(await queuedCount()).toBe(0);
    expect(useOfflineStore.getState().syncing).toBe(false);
  });

  it('drops actions the server rejects and keeps going', async () => {
    server.use(
      http.post(apiUrl('/orders/:id/items'), () => HttpResponse.json({ status: 422, title: 'Order is closed' }, { status: 422 })),
      http.post(apiUrl('/orders/:id/kot'), () => HttpResponse.json({})),
    );
    await enqueue(addItems(3));
    await enqueue({ kind: 'sendKot', orderId: 3 });
    const result = await replay();
    expect(result.sent).toBe(1);
    expect(result.dropped[0]?.problem).toMatchObject({ status: 422, title: 'Order is closed' });
  });

  it('stops at a server or network failure and keeps the rest queued', async () => {
    server.use(http.post(apiUrl('/orders/:id/items'), () => HttpResponse.json({ title: 'Down' }, { status: 503 })));
    await enqueue(addItems(4));
    await enqueue(addItems(4, 'line-2'));
    expect(await replay()).toEqual({ sent: 0, dropped: [] });
    expect(await queuedCount()).toBe(2);
    server.use(http.post(apiUrl('/orders/:id/items'), () => HttpResponse.error()));
    expect((await replay()).sent).toBe(0);
    expect(await queuedCount()).toBe(2);
  });

  it('shares one replay between concurrent callers', async () => {
    server.use(http.post(apiUrl('/orders/:id/kot'), () => HttpResponse.json({})));
    await enqueue({ kind: 'sendKot', orderId: 5 });
    const [a, b] = [replay(), replay()];
    expect(a).toBe(b);
    expect((await a).sent).toBe(1);
  });
});
