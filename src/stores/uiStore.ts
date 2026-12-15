import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Language = 'en' | 'ne';

interface UiState {
  language: Language;
  nepaliDigits: boolean;
  sidebarCollapsed: boolean;
  kdsStation: string;
  /** Outlet of the last sign-in on this device, for the PIN quick-switch list. */
  lastOutletId: number | null;
  kdsSound: boolean;
  setLanguage: (l: Language) => void;
  setNepaliDigits: (v: boolean) => void;
  toggleSidebar: () => void;
  setKdsStation: (s: string) => void;
  setLastOutletId: (id: number) => void;
  setKdsSound: (v: boolean) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      language: 'en',
      nepaliDigits: false,
      sidebarCollapsed: false,
      kdsStation: '',
      lastOutletId: null,
      kdsSound: true,
      setLanguage: (language) => set({ language }),
      setNepaliDigits: (nepaliDigits) => set({ nepaliDigits }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setKdsStation: (kdsStation) => set({ kdsStation }),
      setLastOutletId: (lastOutletId) => set({ lastOutletId }),
      setKdsSound: (kdsSound) => set({ kdsSound }),
    }),
    { name: 'rbs-ui' },
  ),
);
