import { create } from 'zustand';
import type { MeDto } from '@/api/types';

export type LogoutReason = 'manual' | 'expired';

interface AuthState {
  /** Access token lives in memory only; the refresh token is an httpOnly cookie. */
  accessToken: string | null;
  expiresAt: string | null;
  user: MeDto | null;
  permissions: string[];
  outletId: number | null;
  /** True once the startup refresh attempt has finished (signed in or not). */
  ready: boolean;
  logoutReason: LogoutReason | null;
  setAccessToken: (token: string, expiresAt: string) => void;
  setUser: (user: MeDto) => void;
  setOutlet: (outletId: number) => void;
  setReady: () => void;
  logout: (reason?: LogoutReason) => void;
}

export const useAuthStore = create<AuthState>()((set) => ({
  accessToken: null,
  expiresAt: null,
  user: null,
  permissions: [],
  outletId: null,
  ready: false,
  logoutReason: null,
  setAccessToken: (accessToken, expiresAt) => set({ accessToken, expiresAt, logoutReason: null }),
  setUser: (user) => set((s) => ({ user, permissions: user.permissions, outletId: s.outletId ?? user.outletId })),
  setOutlet: (outletId) => set({ outletId }),
  setReady: () => set({ ready: true }),
  logout: (reason = 'manual') =>
    set({
      accessToken: null,
      expiresAt: null,
      user: null,
      permissions: [],
      outletId: null,
      ready: true,
      logoutReason: reason,
    }),
}));

export const hasPerm = (perm: string) => useAuthStore.getState().permissions.includes(perm);
