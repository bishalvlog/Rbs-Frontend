import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSingleFlight } from './useSingleFlight';

describe('useSingleFlight', () => {
  it('ignores a second call while the first is pending, then allows the next one', async () => {
    const { result } = renderHook(() => useSingleFlight());
    let release!: () => void;
    const action = vi.fn(() => new Promise<string>((r) => (release = () => r('done'))));

    const first = result.current(action);
    const second = result.current(action);
    expect(action).toHaveBeenCalledTimes(1);
    await expect(second).resolves.toBeUndefined();

    release();
    await expect(first).resolves.toBe('done');

    const third = result.current(() => Promise.resolve('again'));
    await expect(third).resolves.toBe('again');
  });

  it('frees itself after a failure', async () => {
    const { result } = renderHook(() => useSingleFlight());
    await expect(result.current(() => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
    await expect(result.current(() => Promise.resolve(1))).resolves.toBe(1);
  });
});
