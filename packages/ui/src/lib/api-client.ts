'use client';
import type { ApiErrorBody } from '@tradebridge/types';

/**
 * Browser API client. Same-origin only (/api is proxied by Next), cookies are HttpOnly so
 * JavaScript never sees a session token. Sends the double-submit CSRF header on unsafe
 * methods and transparently refreshes an expired access token once.
 */
export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly details?: unknown) {
    super(message);
  }
}

function readCookie(name: string): string | undefined {
  return document.cookie.split('; ').find((c) => c.startsWith(`${name}=`))?.split('=')[1];
}

let csrfPromise: Promise<string> | null = null;
async function csrfToken(): Promise<string> {
  const existing = readCookie('tb_csrf') ?? readCookie('__Host-tb_csrf');
  if (existing) return decodeURIComponent(existing);
  csrfPromise ??= fetch('/api/v1/auth/csrf', { credentials: 'same-origin' })
    .then((r) => r.json())
    .then((b: { data: { csrfToken: string } }) => b.data.csrfToken)
    .finally(() => (csrfPromise = null));
  return csrfPromise;
}

let refreshing: Promise<boolean> | null = null;
async function tryRefresh(): Promise<boolean> {
  refreshing ??= (async () => {
    const r = await fetch('/api/v1/auth/refresh', { method: 'POST', credentials: 'same-origin', headers: { 'x-csrf-token': await csrfToken() } });
    return r.ok;
  })().finally(() => (refreshing = null));
  return refreshing;
}

export async function api<T>(path: string, init: { method?: string; body?: unknown; retry?: boolean } = {}): Promise<T> {
  const method = init.method ?? 'GET';
  const headers: Record<string, string> = { accept: 'application/json' };
  if (init.body !== undefined) headers['content-type'] = 'application/json';
  if (!['GET', 'HEAD'].includes(method)) headers['x-csrf-token'] = await csrfToken();
  const res = await fetch(`/api/v1${path}`, {
    method,
    headers,
    credentials: 'same-origin',
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  if (res.status === 401 && init.retry !== false && !path.startsWith('/auth/')) {
    if (await tryRefresh()) return api<T>(path, { ...init, retry: false });
  }
  if (res.status === 204) return undefined as T;
  const body = (await res.json().catch(() => null)) as ({ data: T } & Partial<ApiErrorBody>) | null;
  if (!res.ok || !body) {
    const e = body?.error;
    throw new ApiError(res.status, e?.code ?? 'NETWORK_ERROR', e?.message ?? 'Something went wrong. Please try again.', e?.details);
  }
  return body.data;
}
