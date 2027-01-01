/**
 * App Router pages that exist today. `routes.ts` describes the full planned site map; this list
 * says which of those destinations are safe to link to.
 *
 * When a page.tsx is added, add its pattern here (e.g. '/login', '/businesses/[slug]') and every
 * link to it becomes active. `tests/route-availability.test.ts` fails if this list and `src/app`
 * drift apart.
 */
export const implementedRoutes: readonly string[] = [
  '/',
  '/search',
  '/categories',
  '/how-it-works',
  '/help',
  '/businesses/[slug]',
  '/book/[businessSlug]',
  '/checkout/result',
  '/policies/cancellation',
  '/policies/privacy',
  '/policies/terms',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/dashboard',
  '/dashboard/bookings',
  '/dashboard/bookings/[id]',
  '/dashboard/profile',
  '/owner',
  '/owner/onboarding',
  '/owner/business',
  '/owner/services',
  '/owner/availability',
  '/owner/bookings',
  '/owner/profile',
];

function matchesPattern(pattern: string, pathname: string): boolean {
  const patternParts = pattern.split('/');
  const pathParts = pathname.split('/');
  return (
    patternParts.length === pathParts.length &&
    patternParts.every((part, index) =>
      /^\[[^\]]+\]$/.test(part) ? Boolean(pathParts[index]) : part === pathParts[index],
    )
  );
}

export function isRouteAvailable(
  href: string,
  available: readonly string[] = implementedRoutes,
): boolean {
  const pathname = href.split(/[?#]/)[0] || '/';
  return available.some((pattern) => matchesPattern(pattern, pathname));
}
