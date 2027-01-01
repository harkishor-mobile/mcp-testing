'use client';

import { ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/skeleton';
import { siteConfig } from '@/config/site';
import { strings } from '@/config/strings';
import { useAuth } from '@/contexts/auth-context';
import { getPostAuthPath } from '@/lib/post-auth-path';
import { routes } from '@/lib/routes';
import type { UserRole } from '@/types/api';

export interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

/**
 * Client-side route protection compatible with ADR-18 Option W2 in-memory auth.
 * (Next.js Edge middleware cannot access JS memory, so protected UI checks live here;
 * the NestJS backend always remains the authoritative source of authorization.)
 */
export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, status, isAuthenticated, shouldRedirectGuest } = useAuth();

  React.useEffect(() => {
    if (status === 'guest' && shouldRedirectGuest(pathname)) {
      const nextParam = encodeURIComponent(pathname || routes.home);
      router.replace(`${routes.auth.login}?next=${nextParam}`);
    }
  }, [status, pathname, router, shouldRedirectGuest]);

  if (status === 'loading' || !isAuthenticated || !user) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Spinner label={strings.guard.checking} className="h-6 w-6" />
      </div>
    );
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <section className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center px-4 py-16 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-warning-soft text-warning">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-semibold text-foreground">{strings.guard.restrictedTitle}</h1>
        <p className="mt-2 text-sm text-secondary leading-relaxed">
          {strings.guard.restrictedText}
        </p>
        <div className="mt-6 flex gap-3">
          <Button variant="outline" asChild>
            <Link href={routes.home}>{strings.guard.goHome}</Link>
          </Button>
          <Button asChild>
            <Link href={routes.dashboard.bookings}>{strings.guard.myBookings}</Link>
          </Button>
        </div>
      </section>
    );
  }

  return <>{children}</>;
}

/**
 * Redirects authenticated users away from guest-only pages (login/register), honoring `?next=`.
 * The form stays mounted while a sign-in is pending so a failed attempt keeps the typed values.
 * Must be rendered inside a Suspense boundary because it reads the URL query.
 */
export function GuestOnlyRoute({
  children,
  redirectUnverifiedToVerify = false,
}: {
  children: React.ReactNode;
  redirectUnverifiedToVerify?: boolean;
}) {
  const router = useRouter();
  const next = useSearchParams().get('next');
  const { user, isAuthenticated } = useAuth();

  React.useEffect(() => {
    if (isAuthenticated && user) {
      if (redirectUnverifiedToVerify && siteConfig.emailDeliveryEnabled && !user.emailVerified) {
        router.replace(routes.auth.verifyEmail);
      } else {
        router.replace(getPostAuthPath(user.role, next));
      }
    }
  }, [isAuthenticated, user, next, router, redirectUnverifiedToVerify]);

  if (isAuthenticated) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Spinner label={strings.guard.redirecting} className="h-6 w-6" />
      </div>
    );
  }

  return <>{children}</>;
}
