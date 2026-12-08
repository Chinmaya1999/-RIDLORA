'use client';

import { useCallback, useEffect, useState } from 'react';

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const response = await fetch(`/api/v1${path}`, {
    method: options.method ?? (options.body ? 'POST' : 'GET'),
    headers: options.body ? { 'content-type': 'application/json' } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
    cache: 'no-store',
  });
  const data = response.headers.get('content-type')?.includes('json') ? await response.json() : undefined;
  if (!response.ok) throw new Error((data as { message?: string } | undefined)?.message ?? 'Request failed');
  return data as T;
}

export function useData<T>(path: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const reload = useCallback(() => {
    return api<T>(path).then((d) => { setData(d); setError(''); }).catch((e: Error) => setError(e.message));
  }, [path]);
  useEffect(() => { void reload(); }, [reload]);
  return { data, error, reload };
}

/** Runs an action, then reloads; failures are shown to the user. */
export async function run(action: () => Promise<unknown>, reload: () => unknown) {
  try {
    await action();
    await reload();
  } catch (e) {
    alert((e as Error).message);
  }
}
