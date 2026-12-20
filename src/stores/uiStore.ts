import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Language = 'en' | 'ne';
/** Calendar used to show and pick dates: Bikram Sambat or Gregorian. Stored values are always AD. */
export type CalendarSystem = 'bs' | 'ad';

interface UiState {
  language: Language;
  calendar: CalendarSystem;
  setCalendar: (c: CalendarSystem) => void;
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
      calendar: 'bs',
      setCalendar: (calendar) => set({ calendar }),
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
