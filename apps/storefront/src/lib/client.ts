'use client';

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function api<T>(path: string, options: { method?: string; body?: unknown; raw?: Blob } = {}): Promise<T> {
  const response = await fetch(`/api/v1${path}`, {
    method: options.method ?? (options.body || options.raw ? 'POST' : 'GET'),
    headers: options.raw ? { 'content-type': options.raw.type } : options.body ? { 'content-type': 'application/json' } : undefined,
    body: options.raw ?? (options.body ? JSON.stringify(options.body) : undefined),
  });
  const text = await response.text();
  const data = text && response.headers.get('content-type')?.includes('json') ? JSON.parse(text) : undefined;
  if (!response.ok) {
    const message = (data as { message?: string } | undefined)?.message;
    throw new ApiError(response.status === 429 ? 'Too many attempts. Please wait a minute.' : (message ?? 'Something went wrong. Please try again.'), response.status);
  }
  return data as T;
}
