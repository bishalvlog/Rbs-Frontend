import type { ReactNode } from 'react';
import { create } from 'zustand';

interface PrintState {
  doc: { id: number; title: string; content: ReactNode } | null;
  print: (title: string, content: ReactNode) => void;
  done: () => void;
}

/** Holds the receipt or KOT that PrintFrame renders into its hidden 80 mm iframe. */
export const usePrintStore = create<PrintState>()((set) => ({
  doc: null,
  print: (title, content) => set({ doc: { id: Date.now(), title, content } }),
  done: () => set({ doc: null }),
}));
