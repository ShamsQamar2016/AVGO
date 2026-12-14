/**
 * Runs the task, and after each failure again a little later: first after `firstDelayMs`, then twice as long each
 * time, up to `maxDelayMs`, until it succeeds. Returns a function that stops further attempts.
 */
export function retryUntilDone(
  task: () => Promise<void>,
  onFailure: (err: unknown, retryInMs: number) => void,
  { firstDelayMs = 60_000, maxDelayMs = 600_000 }: { firstDelayMs?: number; maxDelayMs?: number } = {},
): () => void {
  let timer: NodeJS.Timeout | undefined;
  let stopped = false;
  const attempt = (delay: number) => {
    task().catch((err: unknown) => {
      if (stopped) return;
      onFailure(err, delay);
      timer = setTimeout(() => attempt(Math.min(delay * 2, maxDelayMs)), delay);
      // A pending attempt does not keep the process alive on its own.
      timer.unref();
    });
  };
  attempt(firstDelayMs);
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
