import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { refreshSession } from '@/api/client';
import { toProblem } from '@/api/problem';
import { qk } from '@/api/queryKeys';
import type { LoginResponse } from '@/api/types';
import { useAuthStore } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { authApi } from './api';

async function completeSignIn(res: LoginResponse) {
  const store = useAuthStore.getState();
  store.setAccessToken(res.accessToken, res.expiresAt);
  const me = await authApi.me();
  store.setUser(me);
  useUiStore.getState().setLastOutletId(me.outletId);
  return me;
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { username: string; password: string; rememberMe: boolean }) =>
      completeSignIn(await authApi.login(body)),
    onSuccess: () => qc.clear(),
  });
}

export function usePinLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { userId: number; pin: string }) => completeSignIn(await authApi.pinLogin(body)),
    onSuccess: () => qc.clear(),
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => authApi.logout().catch(() => undefined),
    onSettled: () => {
      useAuthStore.getState().logout('manual');
      qc.clear();
    },
  });
}

export const usePinUsers = (outletId: number | null) =>
  useQuery({
    queryKey: [...qk.pinUsers, outletId],
    queryFn: () => authApi.pinUsers(outletId!),
    enabled: !!outletId,
    staleTime: 5 * 60_000,
  });

/** The API refuses other calls until a temporary password is changed, so everything on screen is loaded again after it. */
export function useChangePassword() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: authApi.changePassword,
    onSuccess: () => void qc.invalidateQueries(),
  });
}
export const useChangePin = () => useMutation({ mutationFn: authApi.changePin });

/**
 * Restores the session on start (refresh cookie, then /auth/me) and refreshes the access token
 * 60 seconds before it expires while the tab is visible, so the POS never stalls mid-order.
 */
export function useSessionBootstrap() {
  const ready = useAuthStore((s) => s.ready);
  const expiresAt = useAuthStore((s) => s.expiresAt);

  useEffect(() => {
    if (ready) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await refreshSession();
        if (!cancelled) await completeSignIn(res);
      } catch {
        // not signed in: the router sends the user to /login
      } finally {
        if (!cancelled) useAuthStore.getState().setReady();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ready]);

  useEffect(() => {
    if (!expiresAt) return;
    const due = new Date(expiresAt).getTime() - Date.now() - 60_000;
    const run = () => {
      if (document.visibilityState !== 'visible') return;
      refreshSession().catch((e: unknown) => {
        // offline is not "signed out": keep the session (and the offline queue usable); the 401 retry refreshes later
        if (!toProblem(e).network) useAuthStore.getState().logout('expired');
      });
    };
    const timer = setTimeout(run, Math.max(due, 0));
    const onVisible = () => {
      if (document.visibilityState === 'visible' && new Date(expiresAt).getTime() - Date.now() < 60_000) run();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [expiresAt]);
}
