import { HubConnectionBuilder, HubConnectionState, LogLevel, type HubConnection } from '@microsoft/signalr';
import { useEffect, useRef } from 'react';
import { create } from 'zustand';
import { useAuthStore } from '@/stores/authStore';

const HUB_BASE = import.meta.env.VITE_HUB_URL ?? '';

/** Reconnect delays from the design: 0, 2, 5, 10, 30 seconds, then every 30 seconds. */
const RETRY = [0, 2000, 5000, 10000, 30000];

export type HubName = 'tables' | 'kitchen';

interface HubState {
  connected: Record<HubName, boolean>;
  setConnected: (hub: HubName, v: boolean) => void;
}

/** Connection status per hub: drives the top-bar dot and the 15-second polling fallback. */
export const useHubStore = create<HubState>()((set) => ({
  connected: { tables: false, kitchen: false },
  setConnected: (hub, v) => set((s) => ({ connected: { ...s.connected, [hub]: v } })),
}));

export function createHub(hub: HubName, query: Record<string, string | number | undefined> = {}): HubConnection {
  const outletId = useAuthStore.getState().outletId;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...query, outletId }))
    if (v !== undefined && v !== null && String(v) !== '') params.set(k, String(v));
  const qs = params.toString();
  return new HubConnectionBuilder()
    .withUrl(`${HUB_BASE}/hubs/${hub}${qs ? `?${qs}` : ''}`, {
      accessTokenFactory: () => useAuthStore.getState().accessToken ?? '',
    })
    .withAutomaticReconnect({
      nextRetryDelayInMilliseconds: (ctx) => RETRY[Math.min(ctx.previousRetryCount, RETRY.length - 1)] ?? 30000,
    })
    .configureLogging(LogLevel.Warning)
    .build();
}

export type HubHandlers = Record<string, (payload: never) => void>;

/**
 * Keeps one connection to a hub while `enabled`, wires the event handlers and calls `onResync`
 * after every (re)connect so screens refetch what they may have missed.
 */
export function useHub(
  hub: HubName,
  handlers: HubHandlers,
  options: { enabled: boolean; query?: Record<string, string | number | undefined>; onResync?: () => void },
) {
  const handlersRef = useRef(handlers);
  const resyncRef = useRef(options.onResync);
  useEffect(() => {
    handlersRef.current = handlers;
    resyncRef.current = options.onResync;
  });
  const queryKey = JSON.stringify(options.query ?? {});

  useEffect(() => {
    if (!options.enabled) return;
    const setConnected = useHubStore.getState().setConnected;
    const conn = createHub(hub, JSON.parse(queryKey) as Record<string, string>);
    for (const name of Object.keys(handlersRef.current))
      conn.on(name, (payload: never) => handlersRef.current[name]?.(payload));
    conn.onreconnecting(() => setConnected(hub, false));
    conn.onreconnected(() => {
      setConnected(hub, true);
      resyncRef.current?.();
    });
    conn.onclose(() => setConnected(hub, false));
    let stopped = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const start = async (attempt = 0) => {
      try {
        await conn.start();
        if (stopped) return;
        setConnected(hub, true);
        resyncRef.current?.();
      } catch {
        if (!stopped && conn.state === HubConnectionState.Disconnected)
          retry = setTimeout(() => void start(attempt + 1), RETRY[Math.min(attempt + 1, RETRY.length - 1)]);
      }
    };
    // Started on the next tick: React's development double-mount (and a page left at once) then cancels the timer
    // instead of stopping a connection mid-negotiation, which SignalR reports as an error.
    retry = setTimeout(() => void start(), 0);
    return () => {
      stopped = true;
      clearTimeout(retry);
      setConnected(hub, false);
      void conn.stop();
    };
  }, [hub, options.enabled, queryKey]);
}
