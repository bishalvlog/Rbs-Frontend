import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Bell, BellOff, House, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { hubFallbackInterval, REFERENCE_STALE_MS } from '@/api/polling';
import { toProblem } from '@/api/problem';
import { qk } from '@/api/queryKeys';
import { useHubStore } from '@/api/signalr';
import type { KotDto, KotStatus } from '@/api/types';
import { homePath } from '@/features/auth';
import { showProblem } from '@/shared/components/ProblemToast';
import { LoadingState } from '@/shared/components/StatusPages';
import { Perm } from '@/shared/constants/permissions';
import { KOT_COLUMNS } from '@/shared/constants/enums';
import { useNow } from '@/shared/hooks';
import { useOutletSettings } from '@/shared/hooks/useOutletSettings';
import { cn } from '@/shared/lib/cn';
import { minutesSince } from '@/shared/lib/dates';
import { useAuthStore } from '@/stores/authStore';
import { usePrintStore } from '@/stores/printStore';
import { useUiStore } from '@/stores/uiStore';
import { kitchenApi } from '../api';
import { KotCard } from '../components/KotCard';
import { KotTicket } from '../components/KotTicket';
import { kotTimer } from '../timer';
import { useKitchenHub } from '../useKitchenHub';

const NEXT: Record<string, KotStatus> = { New: 'Preparing', Preparing: 'Ready', Ready: 'Served' };
const COLUMN_DOT: Record<string, string> = { New: 'bg-kds-dot-new', Preparing: 'bg-accent', Ready: 'bg-kds-dot-ready' };

/** A failed load on the dark kitchen screen: says so plainly and offers a retry, instead of looking like an empty board. */
function KdsError({ title, error, onRetry }: { title: string; error: unknown; onRetry: () => void }) {
  const { t } = useTranslation();
  const problem = toProblem(error);
  return (
    <div
      role="alert"
      className="bg-danger-tint text-danger tablet:mx-8 rounded-card mx-4 mb-4 flex flex-wrap items-center gap-3 px-4 py-3"
    >
      <AlertTriangle className="size-5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        <p className="text-ink text-sm">{problem.detail ?? problem.title}</p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="bg-danger hover:bg-age-late-strong rounded-input h-11 px-4 text-sm font-semibold text-white"
      >
        {t('Try again')}
      </button>
    </div>
  );
}

/** Kitchen display (FR-ORD-05): one station or all, columns New, Preparing and Ready, live over SignalR. */
export function Component() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const station = useParams().station ?? '';
  const settings = useOutletSettings();
  const live = useHubStore((s) => s.connected.kitchen);
  const sound = useUiStore((s) => s.kdsSound);
  const setSound = useUiStore((s) => s.setKdsSound);
  const setKdsStation = useUiStore((s) => s.setKdsStation);
  const print = usePrintStore((s) => s.print);
  const user = useAuthStore((s) => s.user);
  const canTables = useAuthStore((s) => s.permissions.includes(Perm.TableView));
  const key = qk.kots.board(station);
  // a way out of the full-screen KDS: the user's home screen, or the floor plan when the KDS is their home
  const home = user ? homePath(user) : '/kitchen';
  const leaveTo = home !== '/kitchen' ? home : canTables ? '/tables' : null;

  useKitchenHub(station);
  const stations = useQuery({
    queryKey: qk.activeStations,
    queryFn: kitchenApi.stations,
    staleTime: REFERENCE_STALE_MS,
  });
  const board = useQuery({
    queryKey: key,
    queryFn: () => kitchenApi.board(station),
    refetchInterval: hubFallbackInterval(live, 15_000),
  });
  // Ticket counts on the station tabs. Live updates only arrive for the station on screen, so while one station is
  // open the other tabs' counts come from the all-stations board, refreshed every 15 seconds.
  const allBoard = useQuery({
    queryKey: qk.kots.board(''),
    queryFn: () => kitchenApi.board(''),
    enabled: !!station,
    refetchInterval: 15_000,
  });
  const ticketCount = (code: string) => {
    if (code === station) return board.data?.length;
    const all = station ? allBoard.data : board.data;
    return code ? all?.filter((k) => k.stationCode === code).length : all?.length;
  };

  /** Optimistic: the card moves at once; a failure puts it back with a toast. */
  const advance = useMutation({
    mutationFn: ({ kot, status }: { kot: KotDto; status: KotStatus }) => kitchenApi.setStatus(kot.kotId, status),
    onMutate: async ({ kot, status }) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<KotDto[]>(key);
      qc.setQueryData<KotDto[]>(key, (list = []) =>
        status === 'Served' || status === 'Cancelled'
          ? list.filter((k) => k.kotId !== kot.kotId)
          : list.map((k) => (k.kotId === kot.kotId ? { ...k, status } : k)),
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
  // one clock for the whole board: every second while a ticket counts down to its ready time, else every 15 s
  const now = useNow(kots.some((k) => k.estimatedReadyAt) ? 1000 : 15_000);
  const columnOf = (k: KotDto): KotStatus => (k.isCancellation ? 'New' : k.status);
  // tickets not yet ready that are past their ready time, or past the red ageing limit when they have none
  const late = kots.filter((k) => {
    if (k.status === 'Ready') return false;
    const timer = kotTimer(k, now);
    return timer ? timer.tone === 'late' : minutesSince(k.createdAt, now) >= ageing.red;
  }).length;

  return (
    <div className="bg-kds-screen text-kds-text flex min-h-dvh flex-col">
      <header className="tablet:px-8 flex flex-wrap items-end gap-3 px-4 pt-6 pb-2">
        <div className="me-4">
          <h1 className="font-display text-2xl leading-tight font-semibold tracking-tight text-white">
            {t('Kitchen display')}
          </h1>
          <p className="text-sidebar-muted mt-1 text-sm">{t('Bump a ticket to move it to the next stage')}</p>
        </div>
        <div className="ms-auto flex flex-wrap items-center gap-2">
          <div className="bg-kds-column rounded-input px-4 py-2" aria-live="polite">
            <div className="text-sidebar-muted text-xs">{t('Running late')}</div>
            <div className={cn('font-display text-xl font-semibold', late > 0 ? 'text-kds-late' : 'text-white')}>
              {t('{{n}} tickets', { n: late })}
            </div>
          </div>
        </div>
      </header>
      <div className="tablet:px-8 flex flex-wrap items-center gap-2 px-4 py-3">
        <nav className="flex flex-wrap gap-2" aria-label={t('Stations')}>
          {[{ code: '', name: t('All stations') }, ...(stations.data ?? [])].map((s) => (
            <button
              key={s.code || 'all'}
              type="button"
              onClick={() => {
                setKdsStation(s.code);
                navigate(s.code ? `/kitchen/${s.code}` : '/kitchen');
              }}
              aria-current={station === s.code ? 'page' : undefined}
              className={cn(
                'h-11 rounded-full px-4 text-sm font-semibold',
                station === s.code ? 'bg-accent text-accent-ink' : 'bg-kds-column text-kds-text hover:bg-white/10',
              )}
            >
              {s.name}
              {ticketCount(s.code) !== undefined && (
                <span
                  className={cn(
                    'ms-2 inline-grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-xs font-bold tabular-nums',
                    station === s.code ? 'bg-black/15' : 'bg-white/15',
                  )}
                >
                  {ticketCount(s.code)}
                  <span className="sr-only"> {t('tickets')}</span>
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="ms-auto flex items-center gap-2">
          <span className="me-1 flex items-center gap-2 text-sm">
            <span
              className={cn('size-2.5 rounded-full', live ? 'bg-kds-dot-ready' : 'bg-accent animate-pulse')}
              aria-hidden
            />
            {live ? t('Live') : t('Reconnecting…')}
          </span>
          <button
            type="button"
            onClick={() => setSound(!sound)}
            className="bg-kds-column tap-target hover:bg-white/10"
            aria-pressed={sound}
            aria-label={sound ? t('Mute chime') : t('Turn chime on')}
          >
            {sound ? <Bell className="size-5" /> : <BellOff className="size-5" />}
          </button>
          {leaveTo && (
            <button
              type="button"
              onClick={() => navigate(leaveTo)}
              className="bg-kds-column tap-target hover:bg-white/10"
              aria-label={leaveTo === '/tables' ? t('Tables') : t('Home')}
            >
              <House className="size-5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('/profile')}
            className="bg-kds-column tap-target hover:bg-white/10"
            aria-label={t('My profile')}
          >
            <UserRound className="size-5" />
          </button>
        </div>
      </div>
      {stations.error && (
        <KdsError
          title={t('Stations could not be loaded')}
          error={stations.error}
          onRetry={() => void stations.refetch()}
        />
      )}
      {board.error && (
        <KdsError title={t('Tickets could not be loaded')} error={board.error} onRetry={() => void board.refetch()} />
      )}
      {board.isLoading ? (
        <div className="px-4" role="status" aria-label={t('Loading tickets')}>
          <LoadingState rows={4} />
        </div>
      ) : board.data === undefined ? null : (
        <div className="tablet:grid-cols-3 tablet:px-8 grid flex-1 items-start gap-5 px-4 pb-6">
          {KOT_COLUMNS.map((col) => {
            const items = kots.filter((k) => columnOf(k) === col);
            return (
              <section
                key={col}
                aria-labelledby={`col-${col}`}
                className="bg-kds-column flex min-h-0 flex-col rounded-[18px] p-4"
              >
                <h2
                  id={`col-${col}`}
                  className="mb-3 flex items-center justify-between px-1 text-[15px] font-semibold text-white"
                >
                  <span className="flex items-center gap-2">
                    <span className={cn('size-2.5 rounded-full', COLUMN_DOT[col])} aria-hidden />
                    {t(col)}
                  </span>
                  <span className="text-sidebar-muted text-[13px]">{items.length}</span>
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
                      onAdvance={() =>
                        advance.mutate({ kot, status: kot.isCancellation ? 'Served' : NEXT[kot.status]! })
                      }
                    />
                  ))}
                  {items.length === 0 && (
                    <p className="text-sidebar-muted py-8 text-center text-sm">{t('Nothing here')}</p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
