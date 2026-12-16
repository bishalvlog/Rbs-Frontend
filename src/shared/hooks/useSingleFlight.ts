import { useCallback, useRef } from 'react';

/**
 * Runs an async action at most once at a time. A second Enter, double click or repeated hotkey that arrives before the
 * pending state has rendered is ignored instead of sending the request twice.
 */
export function useSingleFlight() {
  const busy = useRef(false);
  return useCallback(async <T>(action: () => Promise<T>): Promise<T | undefined> => {
    if (busy.current) return undefined;
    busy.current = true;
    try {
      return await action();
    } finally {
      busy.current = false;
    }
  }, []);
}
