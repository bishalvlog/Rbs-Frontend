import { useQueryClient } from '@tanstack/react-query';
import { qk } from '@/api/queryKeys';
import { useHub } from '@/api/signalr';
import type { KotDto } from '@/api/types';
import { useUiStore } from '@/stores/uiStore';
import { playChime } from './chime';

const ACTIVE = new Set(['New', 'Preparing', 'Ready']);

/** Live KOT board for one station (or all): KotCreated, KotStatusChanged, KotCancelled; refetch after reconnect. */
export function useKitchenHub(station: string) {
  const qc = useQueryClient();
  const key = qk.kots.board(station);
  const upsert = (kot: KotDto) =>
    qc.setQueryData<KotDto[]>(key, (list = []) => {
      const rest = list.filter((k) => k.kotId !== kot.kotId);
      return ACTIVE.has(kot.status) ? [...rest, kot].sort((a, b) => a.createdAt.localeCompare(b.createdAt)) : rest;
    });

  useHub(
    'kitchen',
    {
      KotCreated: (kot: KotDto) => {
        upsert(kot);
        if (useUiStore.getState().kdsSound) playChime();
      },
      KotStatusChanged: (kot: KotDto) => upsert(kot),
      KotCancelled: (kot: KotDto) => {
        upsert(kot);
        if (useUiStore.getState().kdsSound) playChime();
      },
    },
    {
      enabled: true,
      query: { station: station || undefined },
      onResync: () => void qc.invalidateQueries({ queryKey: key }),
    },
  );
}
