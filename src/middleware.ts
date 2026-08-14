import { NextResponse, type NextRequest } from 'next/server';
import { isProtectedPath } from '@/lib/auth/policy';
import { SESSION_COOKIE } from '@/lib/auth/constants';

/**
 * Edge guard.
 *
 * The middleware only checks that a session cookie is *present* — verifying the
 * signature and the role needs Node APIs and the session store, so that happens
 * in the route group's layout (`requireAuth`) and in each API handler. This
 * keeps unauthenticated traffic off the app entirely without duplicating the
 * authorization rules at the edge.
 */
export function middleware(request: NextRequest) {
  // Enforce HTTPS on production deployments.
  if (process.env.NODE_ENV === 'production') {
    const proto = request.headers.get('x-forwarded-proto') || request.nextUrl.protocol;
    if (proto && proto !== 'https') {
      const httpsUrl = new URL(request.url);
      httpsUrl.protocol = 'https:';
      return NextResponse.redirect(httpsUrl);
    }
  }
  const { pathname, search } = request.nextUrl;
  if (!isProtectedPath(pathname)) return NextResponse.next();

  if (request.cookies.get(SESSION_COOKIE)?.value) return NextResponse.next();

  const login = new URL('/login', request.url);
  login.searchParams.set('next', `${pathname}${search}`);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/roadmap/:path*',
    '/matching/:path*',
    '/workspace/:path*',
    '/intelligence/:path*',
    '/network/:path*',
    '/coordinator/:path*',
    '/interventions/:path*',
    '/institution/:path*',
    '/admin/:path*',
    '/support/:path*',
    '/archive/:path*',
    '/search/:path*',
    '/people/:path*',
    '/settings/:path*',
    '/messages/:path*',
  ],
};
