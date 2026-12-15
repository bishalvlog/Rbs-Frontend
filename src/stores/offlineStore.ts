import { create } from 'zustand';

interface OfflineState {
  online: boolean;
  queued: number;
  syncing: boolean;
  setOnline: (v: boolean) => void;
  setQueued: (n: number) => void;
  setSyncing: (v: boolean) => void;
}

export const useOfflineStore = create<OfflineState>()((set) => ({
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  queued: 0,
  syncing: false,
  setOnline: (online) => set({ online }),
  setQueued: (queued) => set({ queued }),
  setSyncing: (syncing) => set({ syncing }),
}));
