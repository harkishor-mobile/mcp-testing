'use client';

import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Clock,
  CalendarCheck,
  CreditCard,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import * as React from 'react';
import { BookingStatusBadge } from '@/components/dashboard/status-badges';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { strings } from '@/config/strings';
import { useAuth } from '@/contexts/auth-context';
import { useResumePayment } from '@/hooks/use-resume-payment';
import { ApiClientError } from '@/lib/api-client';
import { bookingsApi } from '@/lib/api/bookings';
import { cn } from '@/lib/cn';
import {
  computeCancellationCutoffIso,
  deriveCheckoutResultState,
  formatHoldRemaining,
  isValidUuid,
} from '@/lib/booking-helpers';
import {
  formatDurationMinutes,
  formatInChicagoTime,
  formatTimezone,
  formatUsdFromCents,
} from '@/lib/formatters';
import { routes } from '@/lib/routes';
import type { CheckoutResultState } from '@/types/booking';

const POLL_INTERVAL_MS = 2500;
const MAX_POLL_ATTEMPTS = 24; // ~60 seconds

function StatusHero({
  state,
}: {
  state: CheckoutResultState;
}) {
  const map: Record<
    CheckoutResultState,
    { icon: React.ReactNode; badge: string; variant: 'info' | 'success' | 'warning' | 'danger'; title: string; body: string }
  > = {
    verifying: {
      icon: <Loader2 className="h-8 w-8 animate-spin text-info" aria-hidden="true" />,
      badge: strings.checkoutResult.badgeVerifying,
      variant: 'info',
      title: strings.checkoutResult.verifyingTitle,
      body: strings.checkoutResult.verifyingText,
    },
    confirmed: {
      icon: (
        <svg viewBox="0 0 24 24" fill="none" className="h-9 w-9 text-success" aria-hidden="true">
          <path
            d="M5 12.5l4.5 4.5L19 7.5"
            pathLength={1}
            stroke="currentColor"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ),
      badge: strings.checkoutResult.badgeConfirmed,
      variant: 'success',
      title: strings.checkoutResult.confirmedTitle,
      body: strings.checkoutResult.confirmedText,
    },
    still_processing: {
      icon: <Clock className="h-8 w-8 text-warning" aria-hidden="true" />,
      badge: strings.checkoutResult.badgePending,
      variant: 'warning',
      title: strings.checkoutResult.processingTitle,
      body: strings.checkoutResult.processingText,
    },
    late_payment_refund: {
      icon: <RotateCcw className="h-8 w-8 text-warning" aria-hidden="true" />,
      badge: strings.checkoutResult.badgeRefund,
      variant: 'warning',
      title: strings.checkoutResult.refundTitle,
      body: strings.checkoutResult.refundText,
    },
    cancelled: {
      icon: <XCircle className="h-8 w-8 text-danger" aria-hidden="true" />,
      badge: strings.checkoutResult.badgeCancelled,
      variant: 'danger',
      title: strings.checkoutResult.cancelledTitle,
      body: strings.checkoutResult.cancelledText,
    },
    expired: {
      icon: <Clock className="h-8 w-8 text-danger" aria-hidden="true" />,
      badge: strings.checkoutResult.badgeExpired,
      variant: 'danger',
      title: strings.checkoutResult.expiredTitle,
      body: strings.checkoutResult.expiredText,
    },
    payment_failed: {
      icon: <AlertTriangle className="h-8 w-8 text-danger" aria-hidden="true" />,
      badge: strings.checkoutResult.badgeFailed,
      variant: 'danger',
      title: strings.checkoutResult.failedTitle,
      body: strings.checkoutResult.failedText,
    },
  };

  const cfg = map[state];
  return (
    <div className="flex flex-col items-center text-center">
      <div
        className={cn(
          'mb-4 flex h-16 w-16 items-center justify-center rounded-full',
          state === 'confirmed' ? 'nk-success-mark bg-success-soft' : 'bg-surface-muted',
        )}
      >
        {cfg.icon}
      </div>
      <Badge variant={cfg.variant}>{cfg.badge}</Badge>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-foreground">
        {cfg.title}
      </h1>
      <p className="mt-2 max-w-lg text-sm leading-relaxed text-secondary">{cfg.body}</p>
    </div>
  );
}

/**
 * Truthful Stripe Checkout return page (NK-13).
 * - NEVER trusts URL query parameters (`session_id`, `cancelled`, etc.) as payment confirmation.
 * - Requires authenticated backend read (`GET /api/v1/bookings/:id`) before displaying Confirmed.
 */
export function CheckoutResultView() {
  const searchParams = useSearchParams();
  const { isAuthenticated, status: authStatus } = useAuth();

  const bookingId = searchParams.get('bookingId') ?? '';
  const cancelledQuery = searchParams.get('cancelled') === 'true';
  const validBookingId = isValidUuid(bookingId);

  const [pollCount, setPollCount] = React.useState(0);
  const { resume, resuming, error: resumeError } = useResumePayment();
  const [nowMs, setNowMs] = React.useState<number | null>(null);

  React.useEffect(() => {
    const initial = window.setTimeout(() => setNowMs(Date.now()), 0);
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, []);

  const pollingTimedOut = pollCount >= MAX_POLL_ATTEMPTS;

  const bookingQuery = useQuery({
    queryKey: ['checkout-booking', bookingId],
    queryFn: async ({ signal }) => {
      const data = await bookingsApi.getBookingById(bookingId, signal);
      setPollCount((c) => c + 1);
      return data;
    },
    enabled: validBookingId && isAuthenticated,
    retry: (count, error) =>
      error instanceof ApiClientError && (error.status === 403 || error.status === 404)
        ? false
        : count < 2,
    refetchInterval: (query) => {
      const booking = query.state.data;
      if (!booking || cancelledQuery || pollingTimedOut) return false;
      const derived = deriveCheckoutResultState(booking, { pollingTimedOut, cancelledByQuery: cancelledQuery });
      return derived === 'verifying' ? POLL_INTERVAL_MS : false;
    },
  });

  const booking = bookingQuery.data;
  const resultState: CheckoutResultState | null = booking
    ? deriveCheckoutResultState(booking, { pollingTimedOut, cancelledByQuery: cancelledQuery })
    : null;

  const holdRemaining =
    nowMs !== null && booking && (resultState === 'verifying' || resultState === 'still_processing')
      ? formatHoldRemaining(booking.expiresAt, nowMs)
      : null;

  const buildVerifyLoginHref = () => {
    const returnQs = searchParams.toString();
    const target = `${routes.checkoutResult}${returnQs ? `?${returnQs}` : ''}`;
    return `${routes.auth.login}?next=${encodeURIComponent(target)}`;
  };

  if (!validBookingId) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 sm:px-6">
        <EmptyState
          title={strings.checkoutResult.missingTitle}
          description={strings.checkoutResult.missingText}
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button asChild>
                <Link href={routes.dashboard.bookings}>{strings.checkoutResult.viewBookings}</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href={routes.search}>{strings.footer.exploreStudios}</Link>
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  if (authStatus === 'loading') {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6" aria-busy="true">
        <Skeleton className="mx-auto h-16 w-16 rounded-full" />
        <Skeleton className="mx-auto mt-4 h-8 w-64" />
        <Skeleton className="mt-6 h-48 w-full rounded-2xl" />
      </div>
    );
  }

  // The session is normally restored after the Stripe redirect; this is for an ended session.
  // Never display Confirmed without an authenticated backend read.
  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <div className="sr-only" aria-live="polite">
          {strings.checkoutResult.signInRequiredTitle}
        </div>
        <Card className="p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-brand">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </div>
          <Badge variant={cancelledQuery ? 'warning' : 'info'}>
            {cancelledQuery
              ? strings.checkoutResult.badgeCancelledReturn
              : strings.checkoutResult.badgeVerifyRequired}
          </Badge>
          <h1 className="mt-3 font-display text-2xl font-semibold text-foreground sm:text-3xl">
            {strings.checkoutResult.signInRequiredTitle}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-secondary">
            {cancelledQuery
              ? strings.checkoutResult.signInCancelledText
              : strings.checkoutResult.signInRequiredText}
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Button size="lg" asChild>
              <Link href={buildVerifyLoginHref()}>
                {strings.checkoutResult.signInToVerify}
              </Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link href={routes.search}>{strings.footer.exploreStudios}</Link>
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (bookingQuery.isLoading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6" aria-busy="true">
        <div className="sr-only" aria-live="polite">
          {strings.checkoutResult.verifyingTitle}
        </div>
        <Skeleton className="mx-auto h-16 w-16 rounded-full" />
        <Skeleton className="mx-auto mt-4 h-8 w-64" />
        <Skeleton className="mt-8 h-56 w-full rounded-2xl" />
      </div>
    );
  }

  if (bookingQuery.isError || !booking || !resultState) {
    const isAccessError =
      bookingQuery.error instanceof ApiClientError &&
      (bookingQuery.error.status === 403 || bookingQuery.error.status === 404);
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <Alert
          variant="error"
          title={
            isAccessError
              ? strings.checkoutResult.notFoundTitle
              : strings.checkoutResult.loadErrorTitle
          }
        >
          <p>
            {isAccessError
              ? strings.checkoutResult.notFoundText
              : strings.checkoutResult.loadErrorText}
          </p>
          {!isAccessError ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => {
                setPollCount(0);
                void bookingQuery.refetch();
              }}
            >
              {strings.errorPages.tryAgain}
            </Button>
          ) : null}
        </Alert>
      </div>
    );
  }

  const canResume =
    booking.status === 'PENDING_PAYMENT' &&
    Boolean(booking.expiresAt) &&
    (nowMs === null || new Date(booking.expiresAt!).getTime() > nowMs);
  const cutoffIso = computeCancellationCutoffIso(
    booking.startAt,
    booking.cancellationHoursSnapshot,
  );

  return (
    <div className="nk-animate-in mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {`${resultState}: ${booking.bookingNumber}`}
      </div>

      <StatusHero state={resultState} />

      {holdRemaining && (resultState === 'verifying' || resultState === 'still_processing') ? (
        <p className="mt-3 text-center text-xs font-medium text-muted tabular-nums">
          {strings.checkoutResult.holdExpiresIn(holdRemaining)}
        </p>
      ) : null}

      <Card className="mt-8 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-muted">
              {strings.checkoutResult.bookingNumberLabel}
            </p>
            <p className="mt-0.5 font-mono text-base font-semibold text-foreground">
              {booking.bookingNumber}
            </p>
          </div>
          <BookingStatusBadge status={booking.status} />
        </div>

        <dl className="mt-4 space-y-3 text-sm">
          {booking.businessName ? (
            <div className="flex items-start justify-between gap-4">
              <dt className="text-secondary">{strings.checkoutResult.studioLabel}</dt>
              <dd className="text-right font-medium text-foreground">{booking.businessName}</dd>
            </div>
          ) : null}
          <div className="flex items-start justify-between gap-4">
            <dt className="text-secondary">{strings.checkoutResult.serviceLabel}</dt>
            <dd className="text-right font-medium text-foreground">
              {`${booking.serviceNameSnapshot} (${formatDurationMinutes(booking.serviceDurationMinutesSnapshot)})`}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-4">
            <dt className="text-secondary">{strings.checkoutResult.whenLabel}</dt>
            <dd className="text-right font-medium text-foreground">
              {`${formatInChicagoTime(booking.startAt)} (${formatTimezone(booking.timezone)})`}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-4">
            <dt className="text-secondary">{strings.booking.subtotalLabel}</dt>
            <dd className="tabular-nums text-foreground">
              {formatUsdFromCents(booking.subtotalCents)}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-4">
            <dt className="text-secondary">{strings.booking.taxLabel}</dt>
            <dd className="tabular-nums text-foreground">
              {booking.taxCents === 0
                ? strings.booking.taxPendingValue
                : formatUsdFromCents(booking.taxCents)}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-4 border-t border-border pt-3 text-base font-semibold">
            <dt className="text-foreground">{strings.checkoutResult.totalLabel}</dt>
            <dd className="tabular-nums text-foreground">
              {formatUsdFromCents(booking.totalCents)}
            </dd>
          </div>
          {resultState === 'confirmed' ? (
            <div className="flex items-start justify-between gap-4 text-xs text-muted">
              <dt>{strings.business.cancellationHeading}</dt>
              <dd className="text-right">
                {strings.booking.freeCancelBefore(formatInChicagoTime(cutoffIso))}
              </dd>
            </div>
          ) : null}
        </dl>
      </Card>

      {resumeError ? (
        <Alert variant="error" className="mt-4">
          {resumeError}
        </Alert>
      ) : null}

      <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
        {resultState === 'confirmed' ? (
          <Button size="lg" asChild>
            <Link href={routes.dashboard.booking(booking.id)}>
              <CalendarCheck className="h-4 w-4" aria-hidden="true" />
              {strings.checkoutResult.viewBooking}
            </Link>
          </Button>
        ) : null}
        {canResume ? (
          <Button
            type="button"
            size="lg"
            isLoading={resuming}
            onClick={() => void resume(booking.id)}
          >
            <CreditCard className="h-4 w-4" aria-hidden="true" />
            {strings.checkoutResult.resumePayment}
          </Button>
        ) : null}
        {resultState === 'still_processing' || resultState === 'verifying' ? (
          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={bookingQuery.isFetching}
            onClick={() => {
              setPollCount(0);
              void bookingQuery.refetch();
            }}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {strings.checkoutResult.checkAgain}
          </Button>
        ) : null}
        {booking.businessSlug &&
        (resultState === 'cancelled' ||
          resultState === 'expired' ||
          resultState === 'payment_failed' ||
          resultState === 'late_payment_refund') ? (
          <Button size="lg" asChild>
            <Link href={routes.book(booking.businessSlug)}>
              {strings.checkoutResult.bookAnotherSlot}
            </Link>
          </Button>
        ) : null}
        <Button variant="outline" size="lg" asChild>
          {resultState === 'confirmed' ? (
            <Link href={routes.search}>{strings.footer.exploreStudios}</Link>
          ) : (
            <Link href={routes.dashboard.bookings}>{strings.checkoutResult.viewBookings}</Link>
          )}
        </Button>
      </div>
    </div>
  );
}
