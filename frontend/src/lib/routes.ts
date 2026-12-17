// Rutas que requieren sesión. Las usan el middleware y el aviso de sesión vencida.
export const PROTECTED_ROUTES = [
  '/dashboard',
  '/company-dashboard',
  '/items/new',
  '/exchanges',
  '/messages',
  '/notifications',
  '/profile',
  '/settings',
  '/admin',
];

export const isProtectedRoute = (pathname: string): boolean =>
  pathname === '/items' ||
  /^\/items\/[^/]+\/edit$/.test(pathname) ||
  PROTECTED_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));

/** Solo rutas internas: evita que ?redirect= lleve a otro sitio. */
export const safeRedirect = (target: string | null): string | null =>
  target && /^\/(?![/\\])/.test(target) ? target : null;
