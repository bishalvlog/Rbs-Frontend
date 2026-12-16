import { createStore, del } from 'idb-keyval';
import { http, HttpResponse } from 'msw';
import { useAuthStore } from '@/stores/authStore';
import { useOfflineStore } from '@/stores/offlineStore';
import { me } from '@/test/fixtures';
import { apiUrl, server } from '@/test/server';
import { enqueue, queuedCount, queuedFor, replay } from './offlineQueue';

const addItems = (orderId: number, clientLineId = 'line-1') => ({
  kind: 'addItems' as const,
  orderId,
  body: { items: [{ menuItemId: 10, quantity: 1, clientLineId }] },
});

/** Empties the queue an earlier test left behind, including actions held for another user. */
async function drain() {
  await del('actions', createStore('rbs-offline', 'queue'));
  await queuedCount();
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
      http.post(apiUrl('/orders/:id/items'), () =>
        HttpResponse.json({ status: 422, title: 'Order is closed' }, { status: 422 }),
      ),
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

  it('keeps actions on 401, 408 and 429 instead of dropping them', async () => {
    await enqueue(addItems(6));
    for (const status of [401, 408, 429]) {
      server.use(
        http.post(apiUrl('/orders/:id/items'), () => HttpResponse.json({ status, title: 'Not now' }, { status })),
      );
      expect(await replay()).toEqual({ sent: 0, dropped: [] });
      expect(await queuedCount()).toBe(1);
    }
  });

  it('does not lose an action enqueued while a replay is running', async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const calls: string[] = [];
    server.use(
      http.post(apiUrl('/orders/:id/kot'), async ({ params }) => {
        calls.push(`kot ${params.id}`);
        if (params.id === '7') await gate;
        return HttpResponse.json({});
      }),
    );
    await enqueue({ kind: 'sendKot', orderId: 7 });
    const running = replay();
    await vi.waitFor(() => expect(calls).toEqual(['kot 7']));
    await enqueue({ kind: 'sendKot', orderId: 8 });
    release();
    expect((await running).sent).toBe(2);
    expect(calls).toEqual(['kot 7', 'kot 8']);
    expect(await queuedCount()).toBe(0);
  });

  describe('owner and outlet (QA-4)', () => {
    const signIn = (userId: number, outletId: number) => {
      useAuthStore.getState().setAccessToken('token', '2099-01-01T00:00:00Z');
      useAuthStore.getState().setUser(me({ userId, outletId }));
      useAuthStore.getState().setOutlet(outletId);
    };

    it('records the user and outlet and replays with the queued outlet header', async () => {
      signIn(11, 2);
      const outlets: (string | null)[] = [];
      server.use(
        http.post(apiUrl('/orders/:id/kot'), ({ request }) => {
          outlets.push(request.headers.get('X-Outlet-Id'));
          return HttpResponse.json({});
        }),
      );
      await enqueue({ kind: 'sendKot', orderId: 20 });
      expect(await queuedFor(20)).toEqual([expect.objectContaining({ userId: 11, outletId: 2 })]);
      useAuthStore.getState().setOutlet(3); // the same user switched outlet meanwhile
      expect((await replay()).sent).toBe(1);
      expect(outlets).toEqual(['2']);
    });

    it('holds actions queued by another user and keeps them queued', async () => {
      signIn(11, 2);
      await enqueue({ kind: 'sendKot', orderId: 21 });
      signIn(12, 2);
      const calls = vi.fn();
      server.use(http.post(apiUrl('/orders/:id/kot'), () => (calls(), HttpResponse.json({}))));
      expect(await replay()).toEqual({ sent: 0, dropped: [], heldForUserId: 11 });
      expect(calls).not.toHaveBeenCalled();
      expect(await queuedCount()).toBe(1);
      signIn(11, 2);
      expect((await replay()).sent).toBe(1);
      expect(await queuedCount()).toBe(0);
    });

    it("keeps sending the signed-in user's actions when another user's are queued ahead of them", async () => {
      signIn(11, 2);
      await enqueue({ kind: 'sendKot', orderId: 501 }); // waiter A, then A signs out
      signIn(12, 2);
      await enqueue(addItems(502, 'b-line'));
      await enqueue({ kind: 'sendKot', orderId: 502 }); // waiter B
      const calls: string[] = [];
      server.use(
        http.post(
          apiUrl('/orders/:id/items'),
          ({ params }) => (calls.push(`items ${String(params.id)}`), HttpResponse.json({})),
        ),
        http.post(
          apiUrl('/orders/:id/kot'),
          ({ params }) => (calls.push(`kot ${String(params.id)}`), HttpResponse.json({})),
        ),
      );
      expect(await replay()).toEqual({ sent: 2, dropped: [], heldForUserId: 11 });
      expect(calls).toEqual(['items 502', 'kot 502']);
      expect((await queuedFor(501)).map((a) => a.userId)).toEqual([11]);
      signIn(11, 2);
      expect((await replay()).sent).toBe(1);
      expect(calls).toEqual(['items 502', 'kot 502', 'kot 501']);
      expect(await queuedCount()).toBe(0);
    });

    it('replays actions queued without an owner as the current user and outlet', async () => {
      await enqueue({ kind: 'sendKot', orderId: 22 }); // no one signed in: like an action from an older version
      signIn(13, 4);
      const outlets: (string | null)[] = [];
      server.use(
        http.post(apiUrl('/orders/:id/kot'), ({ request }) => {
          outlets.push(request.headers.get('X-Outlet-Id'));
          return HttpResponse.json({});
        }),
      );
      expect((await replay()).sent).toBe(1);
      expect(outlets).toEqual(['4']);
    });
  });
});
