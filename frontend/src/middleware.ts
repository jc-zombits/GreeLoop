import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { isProtectedRoute } from '@/lib/routes';

// La cookie solo indica que hay sesión (y de qué tipo); los tokens no viajan en ella.
export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const sessionFlag = request.cookies.get('auth_token')?.value;

  if (isProtectedRoute(pathname) && !sessionFlag) {
    const loginUrl = new URL('/auth?mode=login', request.url);
    loginUrl.searchParams.set('redirect', pathname + search);
    return NextResponse.redirect(loginUrl);
  }

  if (pathname === '/auth' && sessionFlag) {
    const home = sessionFlag === 'company' ? '/company-dashboard' : '/dashboard';
    return NextResponse.redirect(new URL(home, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|public).*)'],
};
