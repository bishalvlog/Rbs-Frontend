import { me } from '@/test/fixtures';
import { hasPerm, useAuthStore } from './authStore';
import { useOfflineStore } from './offlineStore';
import { usePinStore } from './pinStore';
import { usePrintStore } from './printStore';
import { useUiStore } from './uiStore';

describe('authStore', () => {
  it('signs in, keeps the chosen outlet, and checks permissions', () => {
    const s = useAuthStore.getState();
    s.setAccessToken('tok', '2026-12-10T10:00:00Z');
    s.setUser(me({ outletId: 1 }));
    expect(useAuthStore.getState()).toMatchObject({ accessToken: 'tok', outletId: 1, logoutReason: null });
    expect(hasPerm('bill.create')).toBe(true);
    expect(hasPerm('user.manage')).toBe(false);
    s.setOutlet(2);
    s.setUser(me({ outletId: 1 }));
    expect(useAuthStore.getState().outletId).toBe(2);
  });

  it('clears everything on logout and records why', () => {
    useAuthStore.getState().setUser(me());
    useAuthStore.getState().logout('expired');
    expect(useAuthStore.getState()).toMatchObject({
      accessToken: null,
      user: null,
      permissions: [],
      ready: true,
      logoutReason: 'expired',
    });
    useAuthStore.getState().logout();
    expect(useAuthStore.getState().logoutReason).toBe('manual');
  });

  it('marks the session ready', () => {
    useAuthStore.setState({ ready: false });
    useAuthStore.getState().setReady();
    expect(useAuthStore.getState().ready).toBe(true);
  });
});

describe('pinStore', () => {
  it('resolves the waiting caller with the override token', async () => {
    const pending = usePinStore.getState().open('bill.void', 'Void bill');
    expect(usePinStore.getState().request).toMatchObject({ permission: 'bill.void', reason: 'Void bill' });
    usePinStore.getState().finish('override-token');
    await expect(pending).resolves.toBe('override-token');
    expect(usePinStore.getState().request).toBeNull();
  });

  it('cancels an earlier request when a new one opens', async () => {
    const first = usePinStore.getState().open('bill.void');
    const second = usePinStore.getState().open('discount.apply');
    await expect(first).resolves.toBeNull();
    usePinStore.getState().finish(null);
    await expect(second).resolves.toBeNull();
  });
});

describe('offline, print and ui stores', () => {
  it('tracks connectivity and the queue', () => {
    const s = useOfflineStore.getState();
    s.setOnline(false);
    s.setQueued(3);
    s.setSyncing(true);
    expect(useOfflineStore.getState()).toMatchObject({ online: false, queued: 3, syncing: true });
  });

  it('holds one document to print until done', () => {
    usePrintStore.getState().print('Invoice', 'content');
    expect(usePrintStore.getState().doc).toMatchObject({ title: 'Invoice', content: 'content' });
    usePrintStore.getState().done();
    expect(usePrintStore.getState().doc).toBeNull();
  });

  it('keeps device preferences', () => {
    const s = useUiStore.getState();
    s.setLanguage('ne');
    s.setNepaliDigits(true);
    s.toggleSidebar();
    s.setKdsStation('BAR');
    s.setLastOutletId(4);
    s.setKdsSound(false);
    expect(useUiStore.getState()).toMatchObject({
      language: 'ne',
      nepaliDigits: true,
      sidebarCollapsed: true,
      kdsStation: 'BAR',
      lastOutletId: 4,
      kdsSound: false,
    });
    expect(JSON.parse(localStorage.getItem('rbs-ui') ?? '{}').state.kdsStation).toBe('BAR');
  });
});
