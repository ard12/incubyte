import { useEffect, useState } from 'react';

export type BookingEvent = {
  id: string;
  code: string;
  name: string;
  category: string;
  venue: string;
  startsAt: string;
  ticketPrice: string;
  seatsAvailable: number;
};
export const dateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});
export function useEventClock(events: { startsAt: string }[] | null) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    let timer: number | undefined;
    function schedule() {
      window.clearTimeout(timer);
      const current = Date.now();
      setNow(current);
      let next = Infinity;
      for (const event of events ?? []) {
        const start = Date.parse(event.startsAt);
        if (start > current && start < next) next = start;
      }
      // Browser timeout delays are limited to a signed 32-bit integer.
      if (Number.isFinite(next))
        timer = window.setTimeout(schedule, Math.min(next - current, 2147483647));
    }
    schedule();
    document.addEventListener('visibilitychange', schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [events]);
  return now;
}
export type Api = <T>(
  path: string,
  method?: string,
  body?: unknown,
  signal?: AbortSignal,
) => Promise<T>;

export function bookingApi(token: string, onExpired: () => void): Api {
  return async (path, method = 'GET', body, signal) => {
    const response = await fetch('/api/' + path, {
      method,
      signal,
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (response.status === 401) onExpired();
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      throw new Error(detail.error ?? 'Request failed. Please try again.');
    }
    return response.status === 204 ? undefined : response.json();
  };
}

export function useRemote<T>(api: Api, path: string, revision = 0) {
  const [result, setResult] = useState<{ path: string; data: T } | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    api<T>(path, 'GET', undefined, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setResult({ path, data: result });
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [api, path, revision]);
  return { data: result?.path === path ? result.data : null, error };
}

export function useAction() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function run(action: () => Promise<void>, success: string) {
    setPending(true);
    setError('');
    setNotice('');
    try {
      await action();
      setNotice(success);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setPending(false);
    }
  }
  return { run, pending, error, notice };
}
