import { http as msw, HttpResponse } from 'msw';
import { useAuthStore } from '@/stores/authStore';
import { me } from '@/test/fixtures';
import { apiUrl, server } from '@/test/server';
import { http } from './client';

describe('api client', () => {
  beforeEach(() => {
    useAuthStore.getState().setAccessToken('old-token', '2026-12-10T10:00:00Z');
    useAuthStore.getState().setUser(me());
  });

  it('sends the bearer token and outlet header', async () => {
    let headers: Headers | undefined;
    server.use(msw.get(apiUrl('/tables'), ({ request }) => ((headers = request.headers), HttpResponse.json([]))));
    await http.get('/tables');
    expect(headers?.get('authorization')).toBe('Bearer old-token');
    expect(headers?.get('x-outlet-id')).toBe('1');
  });

  it('refreshes once on 401 and repeats the call with the new token', async () => {
    let refreshes = 0;
    server.use(
      msw.post(apiUrl('/auth/refresh'), () => {
        refreshes++;
        return HttpResponse.json({ accessToken: 'new-token', expiresAt: '2026-12-10T11:00:00Z', user: me() });
      }),
      msw.get(apiUrl('/tables'), ({ request }) =>
        request.headers.get('authorization') === 'Bearer new-token'
          ? HttpResponse.json([{ tableId: 1 }])
          : new HttpResponse(null, { status: 401 }),
      ),
    );
    await expect(http.get('/tables')).resolves.toEqual([{ tableId: 1 }]);
    expect(refreshes).toBe(1);
  });

  it('signs out when the refresh fails', async () => {
    server.use(
      msw.post(apiUrl('/auth/refresh'), () => new HttpResponse(null, { status: 401 })),
      msw.get(apiUrl('/tables'), () => new HttpResponse(null, { status: 401 })),
    );
    await expect(http.get('/tables')).rejects.toMatchObject({ status: 401 });
    expect(useAuthStore.getState()).toMatchObject({ user: null, logoutReason: 'expired' });
  });

  it('does not treat a wrong manager PIN as an expired session', async () => {
    let refreshes = 0;
    server.use(
      msw.post(apiUrl('/auth/refresh'), () => (refreshes++, HttpResponse.json({}))),
      msw.post(apiUrl('/auth/verify-pin'), () =>
        HttpResponse.json({ status: 401, title: 'Unauthorized', detail: 'Incorrect PIN.' }, { status: 401 }),
      ),
    );
    await expect(http.post('/auth/verify-pin', { pin: '0000' })).rejects.toMatchObject({
      status: 401,
      detail: 'Incorrect PIN.',
    });
    expect(refreshes).toBe(0);
    expect(useAuthStore.getState().user).not.toBeNull();
  });
});
