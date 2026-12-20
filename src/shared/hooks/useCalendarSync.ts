import { useEffect } from 'react';
import { useUiStore } from '@/stores/uiStore';
import { useOutletSettings } from './useOutletSettings';

/**
 * Applies the outlet's calendar (Settings > General) to every date field on this device. The last known value stays
 * in the UI store, so date fields keep the right calendar offline and before settings load.
 */
export function useCalendarSync() {
  const calendar = useOutletSettings().data?.calendarSystem;
  useEffect(() => {
    if (calendar) useUiStore.getState().setCalendar(calendar === 'AD' ? 'ad' : 'bs');
  }, [calendar]);
}
