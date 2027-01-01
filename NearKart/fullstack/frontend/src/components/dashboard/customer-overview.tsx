'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CalendarCheck, CheckCircle2, CreditCard, Search } from 'lucide-react';
import Link from 'next/link';
import { BusinessThumb } from '@/components/dashboard/business-thumb';
import { LoadError } from '@/components/dashboard/load-error';
import { PaymentDueCard } from '@/components/dashboard/payment-due-card';
import { StatCard } from '@/components/dashboard/stat-card';
import { BookingStatusBadge } from '@/components/dashboard/status-badges';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { strings } from '@/config/strings';
import { useAuth } from '@/contexts/auth-context';
import { customerBookingsApi } from '@/lib/api/dashboard';
import { customerBookingViews, fetchBookingView } from '@/lib/booking-views';
import { formatInChicagoTime, formatUsdFromCents } from '@/lib/formatters';
import { routes } from '@/lib/routes';

const PENDING_REFRESH_MS = 15_000;

export function CustomerOverview() {
  const { user } = useAuth();

  const query = useQuery({
    queryKey: ['customer-bookings', 'overview'],
    queryFn: async ({ signal }) => {
      const list = customerBookingsApi.listMyBookings;
      const [upcoming, pending, completed, recent] = await Promise.all([
        fetchBookingView(list, customerBookingViews.upcoming, { page: 1, limit: 1 }, signal),
        fetchBookingView(list, customerBookingViews.pending, { page: 1, limit: 3 }, signal),
        list({ status: 'COMPLETED', limit: 1 }, signal),
        list({ limit: 5, sortBy: 'createdAt', sortOrder: 'desc' }, signal),
      ]);
      return {
        upcomingCount: upcoming.total,
        nextAppointment: upcoming.items[0] ?? null,
        pendingCount: pending.total,
        pending: pending.items,
        completedCount: completed.total,
        recent: recent.items,
      };
    },
    // A payment that has just been made shows up without a reload.
    refetchInterval: (current) => (current.state.data?.pendingCount ? PENDING_REFRESH_MS : false),
  });

  if (query.isPending) {
    return (
      <div className="space-y-6" aria-busy="true">
        <Skeleton className="h-9 w-64" />
        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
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

  const { upcomingCount, nextAppointment: nextAppt, pendingCount, pending, completedCount, recent } =
    query.data;

  return (
    <div className="nk-stagger flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
        <h2 className="font-display text-3xl font-semibold tracking-tight text-foreground">
          {strings.dashboard.overviewTitle(user?.firstName ?? '')}
        </h2>
        <p className="mt-1 text-sm text-secondary">{strings.dashboard.overviewSubtitle}</p>
        </div>
        <Button asChild>
          <Link href={routes.search}>
            <Search className="h-4 w-4" aria-hidden="true" />
            {strings.dashboard.bookNew}
          </Link>
        </Button>
      </header>

      {pending.map((booking) => (
        <PaymentDueCard key={booking.id} booking={booking} />
      ))}

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <StatCard
          href={routes.dashboard.bookingsTab('upcoming')}
          icon={CalendarCheck}
          tone="brand"
          label={strings.dashboard.statUpcoming}
          value={upcomingCount}
        />
        <StatCard
          href={routes.dashboard.bookingsTab('pending')}
          icon={CreditCard}
          tone="accent"
          label={strings.dashboard.statPendingPayment}
          value={pendingCount}
        />
        <StatCard
          href={routes.dashboard.bookingsTab('past')}
          icon={CheckCircle2}
          tone="info"
          label={strings.dashboard.statCompleted}
          value={completedCount}
        />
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
          <ul className="mt-3 divide-y divide-border">
            {recent.map((b) => (
              <li key={b.id}>
                <Link
                  href={routes.dashboard.booking(b.id)}
                  className="group -mx-3 flex items-center gap-3 rounded-xl px-3 py-3.5 text-sm transition-colors hover:bg-surface-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-2">
                    <span className="min-w-0">
                      <span className="block break-words font-semibold text-foreground">
                        {b.serviceNameSnapshot}
                      </span>
                      <span className="block text-xs text-muted">
                        {`${b.businessName ?? b.bookingNumber} · ${formatInChicagoTime(b.startAt, { timeZone: b.timezone })}`}
                      </span>
                    </span>
                    <span className="flex items-center gap-3">
                      <BookingStatusBadge status={b.status} />
                      <span className="font-semibold tabular-nums text-foreground">
                        {formatUsdFromCents(b.totalCents)}
                      </span>
                    </span>
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-muted transition-[color,transform] duration-300 group-hover:translate-x-1 group-hover:text-brand"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}
