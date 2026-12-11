import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { apiPath, buildQuery, parseError, type Query } from './api';
import type { Role, User } from './types';

// Server Components call the backend directly (not through the /api rewrite)
const BACKEND_URL = process.env.BACKEND_URL ?? 'http://localhost:3000';

export interface ServerFetchOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Query;
  /** true (default): forwards the visitor's cookies, never cached (Dynamic SSR). false: public data, cached (ISR). */
  auth?: boolean;
  /** Seconds to cache public data when auth is false. Default 60. */
  revalidate?: number | false;
  /** On 401 go to /auth/refresh (then login). Default true. */
  redirectOn401?: boolean;
}

// The current URL, set by src/proxy.ts (used to come back after login)
async function currentPath(): Promise<string> {
  const h = await headers();
  return h.get('x-pathname') ?? '/';
}

/**
 * Call the backend from a Server Component (page.tsx / layout.tsx).
 * Private page:  const bookings = await serverFetch<Paginated<Booking>>('/flight-bookings/mine');
 * Public ISR:    const post = await serverFetch<Post>(`/posts/${id}`, { auth: false, revalidate: 60 });
 */
export async function serverFetch<T = unknown>(path: string, options: ServerFetchOptions = {}): Promise<T> {
  const { method = 'GET', body, query, auth = true, revalidate = 60, redirectOn401 = true } = options;

  const requestHeaders: Record<string, string> = {};
  if (body !== undefined) requestHeaders['Content-Type'] = 'application/json';

  const init: RequestInit = {
    method,
    headers: requestHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  };

  if (auth) {
    // ACC-19: forward the httpOnly cookies of this visitor; personal data is never cached
    const cookieHeader = (await cookies()).toString();
    if (cookieHeader) requestHeaders.Cookie = cookieHeader;
    init.cache = 'no-store';
  } else {
    // Public data: cached and regenerated every `revalidate` seconds (ISR)
    init.next = { revalidate };
  }

  const res = await fetch(`${BACKEND_URL}${apiPath(path)}${buildQuery(query)}`, init);

  if (res.status === 401 && auth && redirectOn401) {
    redirect(`/auth/refresh?next=${encodeURIComponent(await currentPath())}`);
  }
  if (!res.ok) throw await parseError(res);

  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** The logged-in user, or null (never redirects). */
export async function getCurrentUser(): Promise<User | null> {
  const cookieStore = await cookies();
  if (!cookieStore.has('access_token')) return null;
  try {
    return await serverFetch<User>('/auth/me', { redirectOn401: false });
  } catch {
    return null;
  }
}

/**
 * Role guard for server layouts/pages, e.g. in app/admin/layout.tsx: const admin = await requireRole('admin');
 * No roles = any logged-in user. Not logged in -> login; temporary password -> change it first; wrong role -> home.
 */
export async function requireRole(...roles: Role[]): Promise<User> {
  const user = await getCurrentUser();
  const here = await currentPath();
  if (!user) redirect(`/auth/refresh?next=${encodeURIComponent(here)}`);
  if (user.mustChangePassword && !here.startsWith('/account/change-password')) {
    redirect('/account/change-password');
  }
  if (roles.length > 0 && !roles.includes(user.role)) redirect('/');
  return user;
}
