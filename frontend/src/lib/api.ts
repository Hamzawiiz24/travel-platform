import { ApiError } from './types';

export type Query = Record<string, string | number | boolean | undefined | null>;

export interface ApiOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Query;
}

// Accepts "/flights/search" or "/api/flights/search"
export function apiPath(path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return clean.startsWith('/api/') ? clean : `/api${clean}`;
}

// { page: 2, city: 'cairo', empty: '' } -> "?page=2&city=cairo"
export function buildQuery(query?: Query): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

// Turns a backend error response { statusCode, message, ... } into an ApiError
export async function parseError(res: Response): Promise<ApiError> {
  let message: string | string[] = res.statusText || 'Something went wrong';
  try {
    const data = await res.json();
    if (data?.message) message = data.message;
  } catch {
    // body was not JSON
  }
  return new ApiError(res.status, message);
}

// ACC-06: if the 30-minute access token expired, try the refresh token once (shared by parallel requests)
let refreshing: Promise<boolean> | null = null;
function tryRefresh(): Promise<boolean> {
  if (!refreshing) {
    refreshing = fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

const NO_REFRESH = /\/auth\/(login|register|refresh|logout)/;

/**
 * Call the backend from a Client Component.
 * The browser sends the httpOnly cookies automatically (ACC-19) - we never touch tokens in JavaScript.
 * Example: const flights = await apiFetch<Paginated<Flight>>('/flights/search', { query: { from: 'CAI' } });
 */
export async function apiFetch<T = unknown>(path: string, options: ApiOptions = {}, canRetry = true): Promise<T> {
  const hasBody = options.body !== undefined;
  const res = await fetch(`${apiPath(path)}${buildQuery(options.query)}`, {
    method: options.method ?? 'GET',
    credentials: 'include',
    headers: hasBody ? { 'Content-Type': 'application/json' } : undefined,
    body: hasBody ? JSON.stringify(options.body) : undefined,
  });

  if (res.status === 401 && canRetry && !NO_REFRESH.test(path)) {
    if (await tryRefresh()) return apiFetch<T>(path, options, false);
  }
  if (!res.ok) throw await parseError(res);

  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** GEN-08: upload one image (multipart/form-data, field "file"). */
export async function uploadImage<T = unknown>(path: string, file: File, fieldName = 'file'): Promise<T> {
  const form = new FormData();
  form.append(fieldName, file);
  const res = await fetch(apiPath(path), { method: 'POST', credentials: 'include', body: form });
  if (!res.ok) throw await parseError(res);
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
