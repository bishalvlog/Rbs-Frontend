import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Recently added items on this device, shown first for fast order entry (NFR-USE-01). */
interface PosState {
  recent: number[];
  touch: (menuItemId: number) => void;
}

export const usePosStore = create<PosState>()(
  persist(
    (set) => ({
      recent: [],
      touch: (id) => set((s) => ({ recent: [id, ...s.recent.filter((x) => x !== id)].slice(0, 12) })),
    }),
    { name: 'rbs-pos' },
  ),
);
