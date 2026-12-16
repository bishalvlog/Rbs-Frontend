import { useHubStore, type HubName } from './signalr';

/**
 * Background-traffic rules (the API is billed per request):
 * - data pushed by a SignalR hub is refreshed by its events, so polling is only a fallback while that hub is down;
 * - data the hub covers only in part keeps a slow safety poll while live (`liveMs`);
 * - reference data that rarely changes is cached long and refreshed by the mutations that change it.
 */
export const REFERENCE_STALE_MS = 30 * 60_000;

/** Interval for a query kept live by a hub: `downMs` while the hub is disconnected, `liveMs` (default none) while live. */
export function hubFallbackInterval(live: boolean, downMs: number, liveMs: number | false = false): number | false {
  return live ? liveMs : downMs;
}

/**
 * Query options for a list the hub keeps up to date: poll every `downMs` and refetch on window focus only while the
 * hub is down (the connection stays open in a background tab, so events are not missed while it is up).
 */
export function useHubFallback(hub: HubName, downMs: number, liveMs: number | false = false) {
  const live = useHubStore((s) => s.connected[hub]);
  return { refetchInterval: hubFallbackInterval(live, downMs, liveMs), refetchOnWindowFocus: !live };
}
