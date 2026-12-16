import { useEffect, useRef, useState } from 'react';

export function useDebounce<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

export type HotkeyMap = Record<string, (e: KeyboardEvent) => void>;

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

/** A modal dialog (Radix sets role and data-state) is open on top of the page. */
const modalOpen = () =>
  document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]') !== null;

/**
 * Cashier hotkeys (NFR-USE-03): F2 new order, F4 generate bill, F8 pay, F9 print, / search.
 * Function keys work while typing; "/" only when no field has focus. Page hotkeys are off while a modal dialog is
 * open, so F8 cannot pay (or F9 print) behind a confirmation or PIN prompt.
 */
export function useHotkeys(map: HotkeyMap, enabled = true) {
  const ref = useRef(map);
  useEffect(() => {
    ref.current = map;
  });
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const handler = ref.current[e.key];
      if (!handler) return;
      if (e.key.length === 1 && isTyping(e.target)) return;
      if (modalOpen()) return;
      e.preventDefault();
      handler(e);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}

/** Current time, ticking every `ms` (KOT ageing, minutes seated). */
export function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

export { useOnlineStatus } from './useOnlineStatus';
export { useSingleFlight } from './useSingleFlight';
