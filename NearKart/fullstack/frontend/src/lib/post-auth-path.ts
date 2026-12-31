import { isRouteAvailable } from '@/lib/route-availability';
import { routes } from '@/lib/routes';
import type { UserRole } from '@/types/api';

const BASE = 'http://internal.invalid';
const authPaths = new Set<string>(Object.values(routes.auth).map((path) => path.split('?')[0] ?? path));

/** Accepts only same-site paths, so `?next=` can never send someone to another website. */
export function getSafeNextPath(next: string | null): string | null {
  if (!next || !next.startsWith('/')) return null;
  try {
    const url = new URL(next, BASE);
    if (url.origin !== BASE || url.pathname.startsWith('//') || authPaths.has(url.pathname)) {
      return null;
    }
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

/** Where to go after signing in: the requested page, then the role's home, then the homepage. */
export function getPostAuthPath(
  role: UserRole,
  next: string | null,
  isAvailable: (href: string) => boolean = isRouteAvailable,
): string {
  const roleHome = role === 'BUSINESS_OWNER' ? routes.owner.home : routes.dashboard.home;
  const candidates = [getSafeNextPath(next), roleHome];
  return candidates.find((path) => path !== null && isAvailable(path)) ?? routes.home;
}

/** Keeps the requested destination when moving between the sign-in and sign-up pages. */
export function withNext(href: string, next: string | null): string {
  const safe = getSafeNextPath(next);
  if (!safe) return href;
  return `${href}${href.includes('?') ? '&' : '?'}next=${encodeURIComponent(safe)}`;
}
