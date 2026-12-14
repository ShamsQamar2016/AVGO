import { afterEach, describe, expect, it, vi } from 'vitest';
import { retryUntilDone } from '../src/lib/retry';

describe('retryUntilDone', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('tries again after longer and longer waits until the task succeeds', async () => {
    vi.useFakeTimers();
    let calls = 0;
    const waits: number[] = [];
    retryUntilDone(
      async () => {
        calls += 1;
        if (calls < 5) throw new Error('domain not ready');
      },
      (_err, retryInMs) => waits.push(retryInMs),
      { firstDelayMs: 1000, maxDelayMs: 4000 },
    );
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toBe(1);
    await vi.advanceTimersByTimeAsync(1000 + 2000 + 4000 + 4000);
    expect(calls).toBe(5);
    expect(waits).toEqual([1000, 2000, 4000, 4000]);
    // Done: nothing more is scheduled.
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls).toBe(5);
  });

  it('stops when told to', async () => {
    vi.useFakeTimers();
    let calls = 0;
    const stop = retryUntilDone(
      async () => {
        calls += 1;
        throw new Error('still failing');
      },
      () => undefined,
      { firstDelayMs: 1000 },
    );
    await vi.advanceTimersByTimeAsync(1000);
    expect(calls).toBe(2);
    stop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls).toBe(2);
  });
});
