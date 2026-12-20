import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import type { CartLine } from '@/stores/cartStore';
import { order } from '@/test/fixtures';
import { apiUrl, server } from '@/test/server';
import { useSendKot } from './hooks';

const line: CartLine = {
  clientLineId: 'c1',
  menuItemId: 12,
  code: 'THALI',
  name: 'Veg thali',
  unitPrice: 450,
  quantity: 1,
  note: '',
  modifiers: [],
  serviceChargeable: true,
  vatable: true,
};

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

describe('useSendKot (QA-13)', () => {
  it('reports lines as added when the KOT step then fails, so the cart does not resend stale line ids', async () => {
    server.use(
      http.post(apiUrl('/orders/42/items'), () => HttpResponse.json(order())),
      http.post(apiUrl('/orders/42/kot'), () =>
        HttpResponse.json({ status: 409, title: 'Order changed' }, { status: 409 }),
      ),
      http.get(apiUrl('/orders/42'), () => HttpResponse.json(order())),
      http.get(apiUrl('/tables'), () => HttpResponse.json([])),
    );
    const onAdded = vi.fn();
    const { result } = renderHook(() => useSendKot(42, onAdded), { wrapper });
    await expect(result.current.mutateAsync([line])).rejects.toMatchObject({ status: 409 });
    expect(onAdded).toHaveBeenCalledWith([line]);
    await waitFor(() => expect(result.current.isError).toBe(true));
  });

  it('does not report lines as added when adding them fails', async () => {
    server.use(
      http.post(apiUrl('/orders/42/items'), () =>
        HttpResponse.json({ status: 422, title: 'Order is closed' }, { status: 422 }),
      ),
    );
    const onAdded = vi.fn();
    const { result } = renderHook(() => useSendKot(42, onAdded), { wrapper });
    await expect(result.current.mutateAsync([line])).rejects.toMatchObject({ status: 422 });
    expect(onAdded).not.toHaveBeenCalled();
  });

  it('sends the chosen add-ons as modifier ids with each line', async () => {
    let body: unknown;
    server.use(
      http.post(apiUrl('/orders/42/items'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(order());
      }),
      http.post(apiUrl('/orders/42/kot'), () => HttpResponse.json(order())),
      http.get(apiUrl('/orders/42'), () => HttpResponse.json(order())),
      http.get(apiUrl('/tables'), () => HttpResponse.json([])),
    );
    const { result } = renderHook(() => useSendKot(42), { wrapper });
    const withCheese = {
      ...line,
      modifiers: [
        { modifierId: 7, name: 'Extra cheese', price: 50 },
        { modifierId: 9, name: 'Olives', price: 30 },
      ],
    };
    await result.current.mutateAsync([withCheese]);
    expect(body).toEqual({
      items: [{ menuItemId: 12, quantity: 1, specialInstructions: null, clientLineId: 'c1', modifierIds: [7, 9] }],
    });
  });
});
