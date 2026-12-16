import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { hubFallbackInterval, useHubFallback } from './polling';
import { useHubStore } from './signalr';

afterEach(() => useHubStore.getState().setConnected('tables', false));

describe('hubFallbackInterval', () => {
  it('does not poll while the hub is connected', () => {
    expect(hubFallbackInterval(true, 15_000)).toBe(false);
  });
  it('polls at the fallback rate while the hub is down', () => {
    expect(hubFallbackInterval(false, 15_000)).toBe(15_000);
  });
  it('keeps a slow safety poll while live when the hub covers the data only in part', () => {
    expect(hubFallbackInterval(true, 20_000, 120_000)).toBe(120_000);
    expect(hubFallbackInterval(false, 20_000, 120_000)).toBe(20_000);
  });
});

describe('useHubFallback', () => {
  it('follows the hub connection: fast poll and focus refetch only while it is down', () => {
    const { result } = renderHook(() => useHubFallback('tables', 30_000));
    expect(result.current).toEqual({ refetchInterval: 30_000, refetchOnWindowFocus: true });

    act(() => useHubStore.getState().setConnected('tables', true));
    expect(result.current).toEqual({ refetchInterval: false, refetchOnWindowFocus: false });

    act(() => useHubStore.getState().setConnected('tables', false));
    expect(result.current.refetchInterval).toBe(30_000);
  });

  it('watches only its own hub', () => {
    const { result } = renderHook(() => useHubFallback('tables', 30_000, 120_000));
    act(() => useHubStore.getState().setConnected('kitchen', true));
    expect(result.current.refetchInterval).toBe(30_000);
    act(() => useHubStore.getState().setConnected('kitchen', false));
  });
});
