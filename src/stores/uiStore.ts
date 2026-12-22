import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Language = 'en' | 'ne';
/** Calendar used to show and pick dates: Bikram Sambat or Gregorian. Stored values are always AD. */
export type CalendarSystem = 'bs' | 'ad';

interface UiState {
  /** Language on screen now: the signed-in user's own choice, else the device language. Not stored here. */
  language: Language;
  /** Language of this device: the sign-in screen and users who have not picked one. */
  deviceLanguage: Language;
  calendar: CalendarSystem;
  setCalendar: (c: CalendarSystem) => void;
  nepaliDigits: boolean;
  sidebarCollapsed: boolean;
  kdsStation: string;
  /** Outlet of the last sign-in on this device, for the PIN quick-switch list. */
  lastOutletId: number | null;
  kdsSound: boolean;
  setLanguage: (l: Language) => void;
  setDeviceLanguage: (l: Language) => void;
  setNepaliDigits: (v: boolean) => void;
  toggleSidebar: () => void;
  setKdsStation: (s: string) => void;
  setLastOutletId: (id: number) => void;
  setKdsSound: (v: boolean) => void;
}

export const isLanguage = (v: unknown): v is Language => v === 'en' || v === 'ne';

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      language: 'en',
      deviceLanguage: 'en',
      calendar: 'bs',
      setCalendar: (calendar) => set({ calendar }),
      nepaliDigits: false,
      sidebarCollapsed: false,
      kdsStation: '',
      lastOutletId: null,
      kdsSound: true,
      setLanguage: (language) => set({ language }),
      setDeviceLanguage: (deviceLanguage) => set({ deviceLanguage, language: deviceLanguage }),
      setNepaliDigits: (nepaliDigits) => set({ nepaliDigits }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setKdsStation: (kdsStation) => set({ kdsStation }),
      setLastOutletId: (lastOutletId) => set({ lastOutletId }),
      setKdsSound: (kdsSound) => set({ kdsSound }),
    }),
    {
      name: 'rbs-ui',
      // the on-screen language belongs to whoever is signed in, so only the device language is kept
      partialize: ({ language: _, ...rest }) => rest,
      merge: (stored, current) => {
        const s = (stored ?? {}) as Partial<UiState>;
        return { ...current, ...s, language: s.deviceLanguage ?? current.deviceLanguage };
      },
    },
  ),
);
