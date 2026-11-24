import { useCallback, useEffect, useEffectEvent, useState } from 'react';

export type AsyncState<T> =
  /** `stale`: the previous result, shown while a new key or a reload loads. */
  | { status: 'loading'; data?: undefined; error?: undefined; stale?: T }
  | { status: 'success'; data: T; error?: undefined; stale?: undefined }
  | { status: 'error'; data?: undefined; error: Error; stale?: undefined };

interface Settled<T> {
  key: string;
  data?: T;
  error?: Error;
}

/**
 * Runs `load` whenever `key` changes (pass null to skip) and ignores stale results.
 * Loading is derived (no result for the current key yet), so there's no flash of
 * old data for a new key.
 */
export function useAsync<T>(key: string | null, load: () => Promise<T>): AsyncState<T> & { reload: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const runKey = key === null ? null : `${key}#${attempt}`;
  const run = useEffectEvent(load);

  useEffect(() => {
    if (runKey === null) return;
    let active = true;
    run().then(
      (data) => active && setSettled({ key: runKey, data }),
      (error: unknown) =>
        active && setSettled({ key: runKey, error: error instanceof Error ? error : new Error(String(error)) }),
    );
    return () => {
      active = false;
    };
  }, [runKey]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  if (!settled || settled.key !== runKey) return { status: 'loading', stale: settled?.data, reload };
  if (settled.error) return { status: 'error', error: settled.error, reload };
  return { status: 'success', data: settled.data as T, reload };
}
