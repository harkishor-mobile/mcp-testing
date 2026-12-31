'use client';

import { ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/skeleton';
import { useAuth } from '@/contexts/auth-context';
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
  const { user, status, isAuthenticated } = useAuth();

  React.useEffect(() => {
    if (status === 'guest') {
      const nextParam = encodeURIComponent(pathname || routes.home);
      router.replace(`${routes.auth.login}?next=${nextParam}`);
    }
  }, [status, pathname, router]);

  if (status === 'loading' || !isAuthenticated || !user) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Spinner label="Checking authentication" className="h-6 w-6" />
      </div>
    );
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <section className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center px-4 py-16 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-warning-soft text-warning">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-semibold text-foreground">Access restricted</h1>
        <p className="mt-2 text-sm text-secondary leading-relaxed">
          Your account role does not have permission to view this area.
        </p>
        <div className="mt-6 flex gap-3">
          <Button variant="outline" asChild>
            <Link href={routes.home}>Go Home</Link>
          </Button>
          <Button asChild>
            <Link href={routes.dashboard.bookings}>My Bookings</Link>
          </Button>
        </div>
      </section>
    );
  }

  return <>{children}</>;
}

/**
 * Redirects already-authenticated users away from guest-only pages (login/register).
 */
export function GuestOnlyRoute({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, status, isAuthenticated } = useAuth();

  React.useEffect(() => {
    if (isAuthenticated && user) {
      const destination =
        user.role === 'BUSINESS_OWNER' ? routes.owner.home : routes.dashboard.home;
      router.replace(destination);
    }
  }, [isAuthenticated, user, router]);

  if (status === 'loading' || isAuthenticated) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Spinner label="Redirecting" className="h-6 w-6" />
      </div>
    );
  }

  return <>{children}</>;
}
