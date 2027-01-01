'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpRight,
  CalendarCheck,
  CheckCircle2,
  Circle,
  Clock,
  PauseCircle,
  PlayCircle,
  Send,
  Star,
} from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';
import { toast } from 'sonner';
import { LoadError } from '@/components/dashboard/load-error';
import { BusinessStatusBadge } from '@/components/dashboard/status-badges';
import { OwnerLoadError } from '@/components/owner/owner-load-error';
import { OwnerPaymentList } from '@/components/owner/owner-payment-list';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { strings } from '@/config/strings';
import { useOwnerBusiness } from '@/hooks/use-owner-business';
import { ApiClientError } from '@/lib/api-client';
import { ownerApi } from '@/lib/api/dashboard';
import { countBookingView, fetchBookingView, ownerBookingViews } from '@/lib/booking-views';
import { formatInChicagoTime, formatUsdFromCents } from '@/lib/formatters';
import { routes } from '@/lib/routes';

export function OwnerOverview() {
  const queryClient = useQueryClient();
  const [pauseConfirmOpen, setPauseConfirmOpen] = React.useState(false);
  const [actionLoading, setActionLoading] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);

  const bizQuery = useOwnerBusiness();

  const bookingsQuery = useQuery({
    queryKey: ['owner-bookings', 'overview'],
    queryFn: async ({ signal }) => {
      const list = ownerApi.listOwnerBookings;
      const [upcoming, needsUpdateCount, completedCount, recent] = await Promise.all([
        fetchBookingView(list, ownerBookingViews.upcoming, { page: 1, limit: 5 }, signal),
        countBookingView(list, ownerBookingViews.needsUpdate, signal),
        countBookingView(list, ownerBookingViews.completed, signal),
        list({ limit: 5, sortBy: 'createdAt', sortOrder: 'desc' }, signal),
      ]);
      return { upcoming, needsUpdateCount, completedCount, recent: recent.items };
    },
    enabled: Boolean(bizQuery.data),
  });

  const handleSubmitReview = async () => {
    setActionError(null);
    setActionLoading(true);
    try {
      await ownerApi.submitForReview();
      toast.success(strings.owner.submitSuccess);
      await queryClient.invalidateQueries({ queryKey: ['owner-business'] });
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    } finally {
      setActionLoading(false);
    }
  };

  const handlePause = async () => {
    setActionError(null);
    setActionLoading(true);
    try {
      await ownerApi.pauseBusiness();
      setPauseConfirmOpen(false);
      toast.success(strings.owner.pauseSuccess);
      await queryClient.invalidateQueries({ queryKey: ['owner-business'] });
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    } finally {
      setActionLoading(false);
    }
  };

  const handleResume = async () => {
    setActionError(null);
    setActionLoading(true);
    try {
      await ownerApi.resumeBusiness();
      toast.success(strings.owner.resumeSuccess);
      await queryClient.invalidateQueries({ queryKey: ['owner-business'] });
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    } finally {
      setActionLoading(false);
    }
  };

  if (bizQuery.isPending) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((k) => (
            <Skeleton key={k} className="h-24 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (bizQuery.isError) {
    return (
      <OwnerLoadError
        title={strings.owner.businessLoadErrorTitle}
        error={bizQuery.error}
        onRetry={() => void bizQuery.refetch()}
      />
    );
  }

  const business = bizQuery.data;
  const stats = bookingsQuery.data;
  const kpis = [
    { icon: CalendarCheck, label: strings.owner.kpiUpcoming, value: stats?.upcoming.total },
    { icon: Clock, label: strings.owner.kpiNeedsUpdate, value: stats?.needsUpdateCount },
    { icon: CheckCircle2, label: strings.owner.kpiCompleted, value: stats?.completedCount },
  ];

  const checklist = [
    { ok: business.readiness.hasGeocodedAddress, label: strings.owner.readinessAddress },
    { ok: business.readiness.hasActiveService, label: strings.owner.readinessService },
    { ok: business.readiness.hasOperatingHours, label: strings.owner.readinessHours },
  ];

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <BusinessStatusBadge status={business.status} />
            <span className="text-xs text-muted">
              {`${business.city}, ${business.state} · ${business.timezone}`}
            </span>
          </div>
          <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-foreground">
            {business.name}
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {business.status === 'ACTIVE' ? (
            <>
              <Button variant="outline" size="sm" asChild>
                <Link href={routes.business(business.slug)}>
                  {strings.owner.viewPublicProfile}
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                isLoading={actionLoading}
                onClick={() => setPauseConfirmOpen(true)}
              >
                <PauseCircle className="h-4 w-4" aria-hidden="true" />
                {strings.owner.pauseListing}
              </Button>
            </>
          ) : null}

          {business.status === 'PAUSED' ? (
            <Button
              type="button"
              size="sm"
              isLoading={actionLoading}
              disabled={!business.readiness.hasActiveService}
              onClick={() => void handleResume()}
            >
              <PlayCircle className="h-4 w-4" aria-hidden="true" />
              {strings.owner.resumeListing}
            </Button>
          ) : null}

          {business.status === 'DRAFT' ? (
            <Button
              type="button"
              size="sm"
              isLoading={actionLoading}
              disabled={!business.readiness.readyForReview}
              onClick={() => void handleSubmitReview()}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              {strings.owner.submitForReview}
            </Button>
          ) : null}
        </div>
      </header>

      {actionError ? <Alert variant="error">{actionError}</Alert> : null}

      {business.status === 'PENDING_REVIEW' ? (
        <Alert variant="info">{strings.owner.pendingReviewNotice}</Alert>
      ) : null}

      {business.status === 'PAUSED' && !business.readiness.hasActiveService ? (
        <Alert variant="warning">{strings.owner.resumeDisabledHint}</Alert>
      ) : null}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {kpis.map(({ icon: Icon, label, value }) => (
          <Card key={label} className="p-5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
              <Icon className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
              {label}
            </div>
            {bookingsQuery.isPending ? (
              <Skeleton className="mt-2 h-8 w-12" />
            ) : (
              <p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">
                {value ?? strings.owner.kpiUnavailable}
              </p>
            )}
          </Card>
        ))}
        <Card className="p-5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
            <Star className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
            {strings.owner.kpiRating}
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">
            {business.reviewCount > 0
              ? `${business.averageRating.toFixed(1)} (${business.reviewCount})`
              : strings.discovery.noRatingYet}
          </p>
        </Card>
      </div>

      {bookingsQuery.isError ? (
        <LoadError
          title={strings.dashboard.loadErrorTitle}
          error={bookingsQuery.error}
          onRetry={() => void bookingsQuery.refetch()}
        />
      ) : (
        <div className="grid gap-6 xl:grid-cols-2">
          <OverviewPanel
            title={strings.owner.upcomingHeading}
            href={routes.owner.bookings}
            linkLabel={strings.owner.viewQueue}
            isPending={bookingsQuery.isPending}
            emptyText={stats?.upcoming.items.length ? null : strings.owner.upcomingEmpty}
          >
            <ul className="divide-y divide-border">
              {stats?.upcoming.items.map((booking) => (
                <li
                  key={booking.id}
                  className="flex items-start justify-between gap-3 py-4 text-sm"
                >
                  <div className="min-w-0">
                    <p className="break-words font-semibold text-foreground">
                      {booking.serviceNameSnapshot}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {formatInChicagoTime(booking.startAt, { timeZone: booking.timezone })}
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums text-foreground">
                    {formatUsdFromCents(booking.totalCents)}
                  </span>
                </li>
              ))}
            </ul>
          </OverviewPanel>
          <OverviewPanel
            title={strings.owner.recentPaymentsHeading}
            href={routes.owner.payments}
            linkLabel={strings.owner.viewPayments}
            isPending={bookingsQuery.isPending}
            emptyText={
              stats?.recent.some((booking) => booking.payment)
                ? null
                : strings.owner.paymentsEmptyTitle
            }
          >
            <OwnerPaymentList bookings={stats?.recent ?? []} />
          </OverviewPanel>
        </div>
      )}

      <Card className="p-6">
        <h3 className="font-display text-lg font-semibold text-foreground">
          {strings.owner.readinessTitle}
        </h3>
        <ul className="mt-4 space-y-2.5 text-sm">
          {checklist.map((item) => (
            <li key={item.label} className="flex items-center gap-2.5">
              {item.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
              ) : (
                <Circle className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
              )}
              <span className={item.ok ? 'text-foreground' : 'text-secondary'}>
                {item.label}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <ConfirmDialog
        open={pauseConfirmOpen}
        onOpenChange={setPauseConfirmOpen}
        title={strings.owner.pauseConfirmTitle}
        description={strings.owner.pauseConfirmText}
        confirmLabel={strings.owner.pauseListing}
        destructive
        isLoading={actionLoading}
        onConfirm={handlePause}
      />
    </div>
  );
}

function OverviewPanel({
  title,
  href,
  linkLabel,
  isPending,
  emptyText,
  children,
}: {
  title: string;
  href: string;
  linkLabel: string;
  isPending: boolean;
  emptyText: string | null;
  children: React.ReactNode;
}) {
  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-semibold text-foreground">{title}</h3>
        <Link
          href={href}
          className="inline-flex items-center rounded text-xs font-semibold text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand pointer-coarse:min-h-11"
        >
          {linkLabel}
        </Link>
      </div>
      {isPending ? (
        <Skeleton className="mt-4 h-32 w-full rounded-xl" aria-busy="true" />
      ) : emptyText ? (
        <p className="mt-4 text-sm text-secondary">{emptyText}</p>
      ) : (
        <div className="mt-1">{children}</div>
      )}
    </Card>
  );
}
