'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CalendarCheck, CheckCircle2, Clock } from 'lucide-react';
import Link from 'next/link';
import { BusinessThumb } from '@/components/dashboard/business-thumb';
import { LoadError } from '@/components/dashboard/load-error';
import { BookingStatusBadge } from '@/components/dashboard/status-badges';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { strings } from '@/config/strings';
import { useAuth } from '@/contexts/auth-context';
import { customerBookingsApi } from '@/lib/api/dashboard';
import { countBookingView, customerBookingViews, fetchBookingView } from '@/lib/booking-views';
import { formatInChicagoTime, formatUsdFromCents } from '@/lib/formatters';
import { routes } from '@/lib/routes';

export function CustomerOverview() {
  const { user } = useAuth();

  const query = useQuery({
    queryKey: ['customer-bookings', 'overview'],
    queryFn: async ({ signal }) => {
      const list = customerBookingsApi.listMyBookings;
      const [upcoming, pendingCount, completed, recent] = await Promise.all([
        fetchBookingView(list, customerBookingViews.upcoming, { page: 1, limit: 1 }, signal),
        countBookingView(list, customerBookingViews.pending, signal),
        list({ status: 'COMPLETED', limit: 1 }, signal),
        list({ limit: 5, sortBy: 'createdAt', sortOrder: 'desc' }, signal),
      ]);
      return {
        upcomingCount: upcoming.total,
        nextAppointment: upcoming.items[0] ?? null,
        pendingCount,
        completedCount: completed.total,
        recent: recent.items,
      };
    },
  });

  if (query.isPending) {
    return (
      <div className="space-y-6" aria-busy="true">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <LoadError
        title={strings.dashboard.loadErrorTitle}
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const { upcomingCount, nextAppointment: nextAppt, pendingCount, completedCount, recent } =
    query.data;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h2 className="font-display text-3xl font-semibold tracking-tight text-foreground">
          {strings.dashboard.overviewTitle(user?.firstName ?? '')}
        </h2>
        <p className="mt-1 text-sm text-secondary">{strings.dashboard.overviewSubtitle}</p>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-muted">
            <CalendarCheck className="h-4 w-4 text-brand" aria-hidden="true" />
            {strings.dashboard.statUpcoming}
          </div>
          <p className="mt-2 text-3xl font-semibold text-foreground tabular-nums">
            {upcomingCount}
          </p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-muted">
            <Clock className="h-4 w-4 text-warning" aria-hidden="true" />
            {strings.dashboard.statPendingPayment}
          </div>
          <p className="mt-2 text-3xl font-semibold text-foreground tabular-nums">
            {pendingCount}
          </p>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-muted">
            <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
            {strings.dashboard.statCompleted}
          </div>
          <p className="mt-2 text-3xl font-semibold text-foreground tabular-nums">
            {completedCount}
          </p>
        </Card>
      </div>

      {nextAppt ? (
        <Card className="p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">
            {strings.dashboard.nextAppointment}
          </p>
          <div className="mt-3 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 items-center gap-4">
              <BusinessThumb slug={nextAppt.businessSlug} />
              <div className="min-w-0">
              <h3 className="font-display text-xl font-semibold text-foreground">
                {nextAppt.serviceNameSnapshot}
              </h3>
              <p className="mt-1 text-sm text-secondary">
                {`${nextAppt.businessName ?? strings.dashboard.studioFallback} · ${formatInChicagoTime(nextAppt.startAt, { timeZone: nextAppt.timezone })}`}
              </p>
              </div>
            </div>
            <Button asChild>
              <Link href={routes.dashboard.booking(nextAppt.id)}>
                {strings.dashboard.viewDetails}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </Card>
      ) : (
        <EmptyState
          title={strings.dashboard.noUpcomingTitle}
          description={strings.dashboard.noUpcomingText}
          action={
            <Button asChild>
              <Link href={routes.search}>{strings.footer.exploreStudios}</Link>
            </Button>
          }
        />
      )}

      {recent.length > 0 ? (
        <Card className="p-6">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-semibold text-foreground">
              {strings.dashboard.recentBookings}
            </h3>
            <Link
              href={routes.dashboard.bookings}
              className="inline-flex items-center rounded text-xs font-semibold text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand pointer-coarse:min-h-11"
            >
              {strings.dashboard.viewAllBookings}
            </Link>
          </div>
          <div className="mt-4 divide-y divide-border">
            {recent.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <div>
                  <p className="font-semibold text-foreground">{b.serviceNameSnapshot}</p>
                  <p className="text-xs text-muted">
                    {`${b.businessName ?? b.bookingNumber} · ${formatInChicagoTime(b.startAt, { timeZone: b.timezone })}`}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <BookingStatusBadge status={b.status} />
                  <span className="font-medium tabular-nums text-foreground">
                    {formatUsdFromCents(b.totalCents)}
                  </span>
                  <Link
                    href={routes.dashboard.booking(b.id)}
                    className="inline-flex items-center rounded text-xs font-semibold text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand pointer-coarse:min-h-11"
                  >
                    {strings.dashboard.viewDetails}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}
    </div>
  );
}
