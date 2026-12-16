import { http, HttpResponse } from 'msw';
import { useAuthStore } from '@/stores/authStore';
import { apiUrl, server } from '@/test/server';
import { layoutUnavailable, loadLayout } from './hooks';

beforeEach(() => useAuthStore.getState().setAccessToken('jwt', '2099-01-01T00:00:00Z'));

describe('loadLayout', () => {
  it('returns the saved layout', async () => {
    const saved = { nav: [{ key: 'menu', hidden: false, label: null, section: null }], reports: [] };
    server.use(http.get(apiUrl('/settings/layout'), () => HttpResponse.json(saved)));
    await expect(loadLayout()).resolves.toEqual(saved);
  });

  it('falls back to the defaults while the endpoint is not deployed (404)', async () => {
    server.use(
      http.get(apiUrl('/settings/layout'), () =>
        HttpResponse.json({ status: 404, title: 'Not Found' }, { status: 404 }),
      ),
    );
    await expect(loadLayout()).resolves.toEqual({ nav: [], reports: [], fallback: true });
  });

  it('falls back to the defaults on a network or server error', async () => {
    server.use(http.get(apiUrl('/settings/layout'), () => HttpResponse.error()));
    await expect(loadLayout()).resolves.toMatchObject({ nav: [], reports: [], fallback: true });
    server.use(
      http.get(apiUrl('/settings/layout'), () => HttpResponse.json({ status: 500, title: 'Boom' }, { status: 500 })),
    );
    await expect(loadLayout()).resolves.toMatchObject({ fallback: true });
  });

  it('treats a malformed body as the defaults', async () => {
    server.use(http.get(apiUrl('/settings/layout'), () => HttpResponse.json({})));
    await expect(loadLayout()).resolves.toEqual({ nav: [], reports: [] });
  });
});

describe('layoutUnavailable', () => {
  it('is true only for a missing endpoint', () => {
    expect(layoutUnavailable({ status: 404, title: 'Not Found' })).toBe(true);
    expect(layoutUnavailable({ status: 400, title: 'One or more validation errors occurred.' })).toBe(false);
  });
});
