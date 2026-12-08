import { NextResponse, type NextRequest } from 'next/server';
import { protectedPrefixes, publicExceptions } from '@/lib/nav';

/**
 * Runs before every page request (Next.js "proxy", formerly middleware).
 * 1. Adds the "x-pathname" header so server pages know the current URL (for login redirects).
 * 2. ACC-10: a guest opening a protected page is sent to /auth/refresh -> /login?next=<page>.
 * This is only UX - the backend still checks every request.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const isPublicException = publicExceptions.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const isProtected =
    !isPublicException && protectedPrefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (isProtected && !request.cookies.has('access_token')) {
    const url = request.nextUrl.clone();
    url.pathname = '/auth/refresh';
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-pathname', pathname + search);
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  // every page except API calls, uploads, Next.js files and static images
  matcher: ['/((?!api|uploads|_next/static|_next/image|favicon.ico|images).*)'],
};
