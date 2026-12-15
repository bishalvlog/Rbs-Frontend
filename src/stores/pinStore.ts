import { create } from 'zustand';

interface PinRequest {
  permission: string;
  reason?: string;
  resolve: (token: string | null) => void;
}

interface PinState {
  request: PinRequest | null;
  open: (permission: string, reason?: string) => Promise<string | null>;
  finish: (token: string | null) => void;
}

/** Drives the single PinDialog: callers await a one-use override token (FR-AUTH-05). */
export const usePinStore = create<PinState>()((set, get) => ({
  request: null,
  open: (permission, reason) =>
    new Promise<string | null>((resolve) => {
      get().request?.resolve(null);
      set({ request: { permission, reason, resolve } });
    }),
  finish: (token) => {
    get().request?.resolve(token);
    set({ request: null });
  },
}));
