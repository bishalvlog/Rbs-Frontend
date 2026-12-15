import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, BellOff, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { qk } from '@/api/queryKeys';
import { useHubStore } from '@/api/signalr';
import type { KotDto, KotStatus } from '@/api/types';
import { showProblem } from '@/shared/components/ProblemToast';
import { KOT_COLUMNS } from '@/shared/constants/enums';
import { useNow } from '@/shared/hooks';
import { useOutletSettings } from '@/shared/hooks/useOutletSettings';
import { cn } from '@/shared/lib/cn';
import { usePrintStore } from '@/stores/printStore';
import { useUiStore } from '@/stores/uiStore';
import { kitchenApi } from '../api';
import { KotCard } from '../components/KotCard';
import { KotTicket } from '../components/KotTicket';
import { useKitchenHub } from '../useKitchenHub';

const NEXT: Record<string, KotStatus> = { New: 'Preparing', Preparing: 'Ready', Ready: 'Served' };

/** Kitchen display (FR-ORD-05): one station or all, columns New, Preparing and Ready, live over SignalR. */
export function Component() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const station = useParams().station ?? '';
  const now = useNow(15_000);
  const settings = useOutletSettings();
  const live = useHubStore((s) => s.connected.kitchen);
  const sound = useUiStore((s) => s.kdsSound);
  const setSound = useUiStore((s) => s.setKdsSound);
  const setKdsStation = useUiStore((s) => s.setKdsStation);
  const print = usePrintStore((s) => s.print);
  const key = qk.kots.board(station);

  useKitchenHub(station);
  const stations = useQuery({ queryKey: qk.stations, queryFn: kitchenApi.stations, staleTime: 10 * 60_000 });
  const board = useQuery({ queryKey: key, queryFn: () => kitchenApi.board(station), refetchInterval: live ? false : 15_000 });

  /** Optimistic: the card moves at once; a failure puts it back with a toast. */
  const advance = useMutation({
    mutationFn: ({ kot, status }: { kot: KotDto; status: KotStatus }) => kitchenApi.setStatus(kot.kotId, status),
    onMutate: async ({ kot, status }) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<KotDto[]>(key);
      qc.setQueryData<KotDto[]>(key, (list = []) =>
        status === 'Served' || status === 'Cancelled' ? list.filter((k) => k.kotId !== kot.kotId) : list.map((k) => (k.kotId === kot.kotId ? { ...k, status } : k)),
      );
      return { prev };
    },
    onError: (e, _v, ctx) => {
      qc.setQueryData(key, ctx?.prev);
      showProblem(e);
    },
  });

  const printKot = (kot: KotDto) => {
    print(`KOT ${kot.kotNo}`, <KotTicket kot={kot} />);
    void kitchenApi.markPrinted(kot.kotId).catch(() => undefined);
  };

  const ageing = { amber: settings.data?.kotAmberMinutes ?? 10, red: settings.data?.kotRedMinutes ?? 20 };
  const kots = board.data ?? [];
  const columnOf = (k: KotDto): KotStatus => (k.isCancellation ? 'New' : k.status);

  return (
    <div className="flex min-h-dvh flex-col bg-kds-screen text-kds-text">
      <header className="flex flex-wrap items-center gap-2 px-4 py-3">
        <h1 className="mr-4 text-xl font-semibold">{t('Kitchen display')}</h1>
        <nav className="flex flex-wrap gap-1" aria-label={t('Stations')}>
          {[{ code: '', name: t('All stations') }, ...(stations.data ?? [])].map((s) => (
            <button
              key={s.code || 'all'}
              type="button"
              onClick={() => {
                setKdsStation(s.code);
                navigate(s.code ? `/kitchen/${s.code}` : '/kitchen');
              }}
              aria-current={station === s.code ? 'page' : undefined}
              className={cn('h-11 rounded-[6px] px-4 text-sm font-medium', station === s.code ? 'bg-kds-start text-white' : 'bg-kds-card hover:bg-white/10')}
            >
              {s.name}
            </button>
          ))}
        </nav>
        <span className="ml-auto flex items-center gap-2 text-sm">
          <span className={cn('size-2.5 rounded-full', live ? 'bg-emerald-400' : 'animate-pulse bg-amber-400')} aria-hidden />
          {live ? t('Live') : t('Reconnecting…')}
        </span>
        <button type="button" onClick={() => setSound(!sound)} className="grid size-11 place-items-center rounded-[6px] bg-kds-card" aria-pressed={sound} aria-label={sound ? t('Mute chime') : t('Turn chime on')}>
          {sound ? <Bell className="size-5" /> : <BellOff className="size-5" />}
        </button>
        <button type="button" onClick={() => navigate('/profile')} className="grid size-11 place-items-center rounded-[6px] bg-kds-card" aria-label={t('My profile')}>
          <UserRound className="size-5" />
        </button>
      </header>
      <div className="grid flex-1 gap-4 px-4 pb-4 tablet:grid-cols-3">
        {KOT_COLUMNS.map((col) => {
          const items = kots.filter((k) => columnOf(k) === col);
          return (
            <section key={col} aria-labelledby={`col-${col}`} className="flex min-h-0 flex-col rounded-[8px] bg-black/15 p-3">
              <h2 id={`col-${col}`} className="mb-3 flex items-center justify-between text-sm font-semibold tracking-wide uppercase opacity-80">
                {t(col)} <span className="rounded-full bg-white/10 px-2">{items.length}</span>
              </h2>
              <div className="space-y-3 overflow-y-auto">
                {items.map((kot) => (
                  <KotCard
                    key={kot.kotId}
                    kot={kot}
                    now={now}
                    ageing={ageing}
                    busy={advance.isPending && advance.variables?.kot.kotId === kot.kotId}
                    onPrint={() => printKot(kot)}
                    onAdvance={() => advance.mutate({ kot, status: kot.isCancellation ? 'Served' : NEXT[kot.status]! })}
                  />
                ))}
                {items.length === 0 && <p className="py-8 text-center text-sm text-slate-400">{t('Nothing here')}</p>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
