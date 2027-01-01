'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CreditCard, ShieldCheck, Star } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';
import { toast } from 'sonner';
import { BusinessThumb } from '@/components/dashboard/business-thumb';
import { DetailItem } from '@/components/dashboard/detail-item';
import { LoadError } from '@/components/dashboard/load-error';
import { BookingStatusBadge, PaymentStatusBadge } from '@/components/dashboard/status-badges';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { strings } from '@/config/strings';
import { useAuth } from '@/contexts/auth-context';
import { useNow } from '@/hooks/use-now';
import { ApiClientError } from '@/lib/api-client';
import { bookingsApi } from '@/lib/api/bookings';
import { customerBookingsApi } from '@/lib/api/dashboard';
import {
  computeCancellationCutoffIso,
  isAllowedStripeCheckoutUrl,
} from '@/lib/booking-helpers';
import {
  canCustomerCancelBooking,
  canCustomerReviewBooking,
  isCustomerFullRefundEligible,
} from '@/lib/dashboard-helpers';
import { formatDurationMinutes, formatInChicagoTime, formatUsdFromCents } from '@/lib/formatters';
import { routes } from '@/lib/routes';
import { refundReasonLabel, refundStatusLabel } from '@/lib/status-labels';

export function CustomerBookingDetail({ bookingId }: { bookingId: string }) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const nowMs = useNow();
  const [cancelOpen, setCancelOpen] = React.useState(false);
  const [cancelReason, setCancelReason] = React.useState('');
  const [cancelling, setCancelling] = React.useState(false);
  const [cancelError, setCancelError] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [resuming, setResuming] = React.useState(false);
  const [finalizingMessage, setFinalizingMessage] = React.useState<string | null>(null);

  // Review state
  const [rating, setRating] = React.useState(5);
  const [comment, setComment] = React.useState('');
  const [submittingReview, setSubmittingReview] = React.useState(false);
  const [reviewSubmitted, setReviewSubmitted] = React.useState(false);
  const [reviewError, setReviewError] = React.useState<string | null>(null);

  const query = useQuery({
    queryKey: ['booking-detail', bookingId],
    queryFn: ({ signal }) => bookingsApi.getBookingById(bookingId, signal),
    retry: (count, error) =>
      error instanceof ApiClientError && (error.status === 403 || error.status === 404)
        ? false
        : count < 1,
  });

  const handleResume = async () => {
    setActionError(null);
    setResuming(true);
    try {
      const res = await bookingsApi.resumeCheckoutSession(bookingId);
      if (!isAllowedStripeCheckoutUrl(res.checkoutUrl)) {
        setActionError(strings.booking.invalidCheckoutUrl);
        return;
      }
      window.location.assign(res.checkoutUrl);
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    } finally {
      setResuming(false);
    }
  };

  const handleCancel = async () => {
    setCancelError(null);
    setCancelling(true);
    try {
      const res = await customerBookingsApi.cancelBooking(bookingId, cancelReason);
      setCancelOpen(false);
      setCancelReason('');
      if (res.paymentStatus === 'FINALIZING_AUTO_REFUND') {
        setFinalizingMessage(strings.dashboard.cancelFinalizingRefund);
        toast.info(strings.dashboard.cancelFinalizingRefund);
      } else {
        toast.success(strings.dashboard.cancelSuccess);
      }
    } catch (err) {
      setCancelError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    } finally {
      setCancelling(false);
      // Also after a failure: a rejected cancellation usually means the booking has changed.
      void queryClient.invalidateQueries({ queryKey: ['booking-detail', bookingId] });
      void queryClient.invalidateQueries({ queryKey: ['customer-bookings'] });
    }
  };

  const handleSubmitReview = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setReviewError(null);
    setSubmittingReview(true);
    try {
      await customerBookingsApi.submitReview(bookingId, {
        rating,
        comment: comment.trim() || undefined,
      });
      setReviewSubmitted(true);
      toast.success(strings.dashboard.reviewSubmitted);
    } catch (err) {
      setReviewError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    } finally {
      setSubmittingReview(false);
    }
  };

  if (query.isPending) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-6 w-36" />
        <Skeleton className="h-56 w-full rounded-2xl" />
      </div>
    );
  }

  const unavailable =
    query.error instanceof ApiClientError && [400, 403, 404].includes(query.error.status);
  if (query.isError && !unavailable) {
    return (
      <LoadError
        title={strings.dashboard.bookingLoadErrorTitle}
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    );
  }

  if (query.isError) {
    return (
      <Alert variant="error" title={strings.checkoutResult.notFoundTitle}>
        <p>{strings.checkoutResult.notFoundText}</p>
        <Button variant="outline" size="sm" className="mt-3" asChild>
          <Link href={routes.dashboard.bookings}>{strings.dashboard.backToBookings}</Link>
        </Button>
      </Alert>
    );
  }

  const booking = query.data;

  // The backend also lets a studio owner read this booking, but not act on it as the customer.
  if (booking.customerId !== user?.id) {
    return (
      <Alert variant="info" title={strings.dashboard.ownerViewTitle}>
        <p>{strings.dashboard.ownerViewText}</p>
        <Button variant="outline" size="sm" className="mt-3" asChild>
          <Link href={routes.owner.bookings}>{strings.dashboard.ownerViewAction}</Link>
        </Button>
      </Alert>
    );
  }

  const effectiveNow = nowMs ?? 0;
  const canCancel = nowMs !== null && canCustomerCancelBooking(booking, effectiveNow);
  const fullRefund = nowMs !== null && isCustomerFullRefundEligible(booking, effectiveNow);
  const canResume =
    booking.status === 'PENDING_PAYMENT' &&
    Boolean(booking.expiresAt && nowMs !== null && new Date(booking.expiresAt).getTime() > effectiveNow);
  const cutoffIso = computeCancellationCutoffIso(
    booking.startAt,
    booking.cancellationHoursSnapshot,
  );
  const afterStart =
    (booking.status === 'CONFIRMED' || booking.status === 'PENDING_PAYMENT') &&
    nowMs !== null &&
    effectiveNow >= new Date(booking.startAt).getTime();

  return (
    <div className="flex flex-col gap-6">
      <Link
        href={routes.dashboard.bookings}
        className="inline-flex w-fit items-center gap-1.5 pointer-coarse:min-h-11 text-sm font-medium text-secondary hover:text-brand"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {strings.dashboard.backToBookings}
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <BusinessThumb slug={booking.businessSlug} className="h-20 w-20" />
          <div className="min-w-0">
            <h2 className="break-words font-display text-2xl font-semibold text-foreground sm:text-3xl">
              {booking.serviceNameSnapshot}
            </h2>
            {booking.businessSlug ? (
              <Link
                href={routes.business(booking.businessSlug)}
                className="mt-1 inline-flex items-center rounded text-sm font-medium text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand pointer-coarse:min-h-11"
              >
                {booking.businessName ?? strings.dashboard.studioFallback}
              </Link>
            ) : null}
          </div>
        </div>
        <BookingStatusBadge status={booking.status} />
      </header>

      {finalizingMessage ? <Alert variant="info">{finalizingMessage}</Alert> : null}
      {actionError ? <Alert variant="error">{actionError}</Alert> : null}

      <Card className="p-6">
        <dl className="grid gap-5 text-sm sm:grid-cols-2">
          <DetailItem label={strings.dashboard.appointmentLabel}>
            {strings.dashboard.appointmentRange(
              formatInChicagoTime(booking.startAt, { timeZone: booking.timezone }),
              formatInChicagoTime(booking.endAt, {
                timeZone: booking.timezone,
                month: undefined,
                day: undefined,
                year: undefined,
              }),
              booking.timezone,
            )}
          </DetailItem>
          <DetailItem label={strings.dashboard.referenceLabel}>
            <span className="font-mono">{booking.bookingNumber}</span>
          </DetailItem>
          <DetailItem label={strings.checkoutResult.serviceLabel}>
            {`${booking.serviceNameSnapshot} (${formatDurationMinutes(booking.serviceDurationMinutesSnapshot)})`}
          </DetailItem>
          <DetailItem label={strings.booking.subtotalLabel}>
            <span className="tabular-nums">{formatUsdFromCents(booking.subtotalCents)}</span>
          </DetailItem>
          <DetailItem label={strings.checkoutResult.totalLabel}>
            <span className="text-base font-semibold tabular-nums">
              {formatUsdFromCents(booking.totalCents)}
            </span>
          </DetailItem>
        </dl>

        <section className="mt-5 border-t border-border pt-5">
          <h3 className="text-sm font-semibold text-foreground">
            {strings.dashboard.paymentHeading}
          </h3>
          <dl className="mt-3 grid gap-5 text-sm sm:grid-cols-2">
            <DetailItem label={strings.dashboard.paymentStatusLabel}>
              <PaymentStatusBadge status={booking.payment?.status} />
            </DetailItem>
            {booking.payment ? (
              <DetailItem label={strings.dashboard.amountChargedLabel}>
                <span className="tabular-nums">
                  {formatUsdFromCents(booking.payment.amountCents)}
                </span>
              </DetailItem>
            ) : null}
            {booking.payment?.paidAt ? (
              <DetailItem label={strings.dashboard.paidOnLabel}>
                {formatInChicagoTime(booking.payment.paidAt, { timeZone: booking.timezone })}
              </DetailItem>
            ) : null}
            {booking.payment && booking.payment.refundedAmountCents > 0 ? (
              <DetailItem label={strings.dashboard.amountRefundedLabel}>
                <span className="tabular-nums">
                  {formatUsdFromCents(booking.payment.refundedAmountCents)}
                </span>
              </DetailItem>
            ) : null}
          </dl>
        </section>

        {booking.customerNotes ? (
          <div className="mt-5 border-t border-border pt-4 text-sm">
            <p className="text-xs font-medium text-muted">{strings.dashboard.notesLabel}</p>
            <p className="mt-1 text-secondary">{booking.customerNotes}</p>
          </div>
        ) : null}

        {booking.cancellationReason ? (
          <div className="mt-4 text-sm">
            <p className="text-xs font-medium text-muted">
              {strings.dashboard.cancellationReasonLabel}
            </p>
            <p className="mt-1 text-secondary">{booking.cancellationReason}</p>
          </div>
        ) : null}

        <div className="mt-5 rounded-xl border border-border bg-surface-muted/50 p-3.5 text-xs text-secondary">
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
            <div>
              <h3 className="font-semibold text-foreground">{strings.dashboard.policyHeading}</h3>
              <p className="mt-0.5">{strings.business.cancellationSummary(booking.cancellationHoursSnapshot)}</p>
              <p className="mt-0.5 font-medium text-foreground">
                {strings.booking.freeCancelBefore(
                  formatInChicagoTime(cutoffIso, { timeZone: booking.timezone }),
                )}
              </p>
            </div>
          </div>
        </div>

        {booking.refunds.length > 0 ? (
          <div className="mt-5 border-t border-border pt-4">
            <h3 className="text-sm font-semibold text-foreground">
              {strings.dashboard.refundsHeading}
            </h3>
            <ul className="mt-2 space-y-2 text-xs text-secondary">
              {booking.refunds.map((ref) => (
                <li key={ref.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span>{`${refundReasonLabel(ref.reason)} · ${refundStatusLabel(ref.status)}`}</span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatUsdFromCents(ref.amountCents)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="mt-6 flex flex-wrap gap-3">
          {canResume ? (
            <Button type="button" isLoading={resuming} onClick={() => void handleResume()}>
              <CreditCard className="h-4 w-4" aria-hidden="true" />
              {strings.checkoutResult.resumePayment}
            </Button>
          ) : null}
          {canCancel ? (
            <Button
              type="button"
              variant="outline"
              className="text-danger hover:text-danger"
              onClick={() => {
                setCancelError(null);
                setCancelOpen(true);
              }}
            >
              {strings.dashboard.cancelAction}
            </Button>
          ) : afterStart ? (
            <p className="text-xs text-muted">{strings.dashboard.cancelDisabledAfterStart}</p>
          ) : null}
        </div>
      </Card>

      {canCustomerReviewBooking(booking) ? (
        <Card className="p-6">
          <h3 className="font-display text-xl font-semibold text-foreground">
            {strings.dashboard.reviewHeading}
          </h3>
          <p className="mt-1 text-sm text-secondary">{strings.dashboard.reviewSubtext}</p>

          {reviewSubmitted ? (
            <Alert variant="success" className="mt-4">
              {strings.dashboard.reviewSubmitted}
            </Alert>
          ) : (
            <form onSubmit={(e) => void handleSubmitReview(e)} className="mt-4 space-y-4">
              {reviewError ? <Alert variant="error">{reviewError}</Alert> : null}
              <div>
                <Label id="review-rating-label">{strings.dashboard.reviewRatingLabel}</Label>
                <div
                  role="group"
                  aria-labelledby="review-rating-label"
                  className="mt-1 flex items-center"
                >
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      aria-label={strings.dashboard.reviewStarAria(star)}
                      aria-pressed={rating === star}
                      onClick={() => setRating(star)}
                      className="inline-flex h-11 w-11 items-center justify-center rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                    >
                      <Star
                        className={
                          star <= rating
                            ? 'h-6 w-6 fill-accent text-accent'
                            : 'h-6 w-6 text-border-strong'
                        }
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <Label htmlFor="review-comment">{strings.dashboard.reviewCommentLabel}</Label>
                <textarea
                  id="review-comment"
                  rows={3}
                  maxLength={1000}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={strings.dashboard.reviewCommentPlaceholder}
                  className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                />
              </div>
              <Button type="submit" isLoading={submittingReview}>
                {strings.dashboard.reviewSubmit}
              </Button>
            </form>
          )}
        </Card>
      ) : null}

      <Dialog open={cancelOpen} onOpenChange={(open) => !cancelling && setCancelOpen(open)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{strings.dashboard.cancelDialogTitle}</DialogTitle>
            <DialogDescription>
              {booking.status === 'PENDING_PAYMENT'
                ? strings.dashboard.cancelPendingNote
                : fullRefund
                  ? strings.dashboard.cancelRefundEligible(booking.cancellationHoursSnapshot)
                  : strings.dashboard.cancelNonRefundable(booking.cancellationHoursSnapshot)}
            </DialogDescription>
          </DialogHeader>
          {cancelError ? <Alert variant="error">{cancelError}</Alert> : null}
          <div className="py-2">
            <Label htmlFor="cancel-reason">{strings.dashboard.cancelReasonLabel}</Label>
            <textarea
              id="cancel-reason"
              rows={2}
              maxLength={500}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder={strings.dashboard.cancelReasonPlaceholder}
              className="mt-1.5 w-full rounded-xl border border-border-strong bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={cancelling}
              onClick={() => setCancelOpen(false)}
            >
              {strings.dashboard.keepBooking}
            </Button>
            <Button
              type="button"
              variant="danger"
              isLoading={cancelling}
              onClick={() => void handleCancel()}
            >
              {strings.dashboard.cancelConfirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
