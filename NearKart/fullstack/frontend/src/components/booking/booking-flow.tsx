'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import * as React from 'react';
import { BookingSteps } from '@/components/booking/booking-steps';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { strings } from '@/config/strings';
import { useAuth } from '@/contexts/auth-context';
import { ApiClientError } from '@/lib/api-client';
import { bookingsApi } from '@/lib/api/bookings';
import { discoveryApi } from '@/lib/api/discovery';
import {
  addDaysToYmd,
  groupSlotsByDayPart,
  computeCancellationCutoffIso,
  formatYmdChip,
  formatYmdHeading,
  generateIdempotencyKey,
  getLocalTodayYmd,
  isAllowedStripeCheckoutUrl,
  isDateWithinBookingWindow,
  isCheckoutInProgressError,
} from '@/lib/booking-helpers';
import { isOwnBusinessProfile } from '@/lib/business-helpers';
import {
  formatDurationMinutes,
  formatInChicagoTime,
  formatTimezone,
  formatUsdFromCents,
} from '@/lib/formatters';
import { routes } from '@/lib/routes';
import type { AvailableSlot } from '@/types/booking';
import type { PublicBusinessProfile } from '@/types/discovery';

const sectionClass = 'scroll-mt-24 rounded-2xl border border-border bg-surface p-5 shadow-nk-sm sm:p-6';
const MAX_NOTES_LENGTH = 500;
const QUICK_DAY_COUNT = 14;

export function BookingFlow({
  businessSlug,
  initialBusiness,
}: {
  businessSlug: string;
  initialBusiness: PublicBusinessProfile | null;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user, isAuthenticated, status: authStatus } = useAuth();

  const businessQuery = useQuery({
    queryKey: ['business-profile', businessSlug],
    queryFn: ({ signal }) => discoveryApi.getBusinessBySlug(businessSlug, signal),
    initialData: initialBusiness ?? undefined,
    retry: (count, error) =>
      error instanceof ApiClientError && error.status === 404 ? false : count < 2,
  });

  const ownerIdentityQuery = useQuery({
    queryKey: ['my-business-identity', user?.id],
    queryFn: ({ signal }) => discoveryApi.getMyBusinessIdentity(signal),
    enabled: isAuthenticated && user?.role === 'BUSINESS_OWNER',
    retry: false,
    staleTime: 60 * 1000,
  });

  const business = businessQuery.data;
  const businessTimezone = business?.timezone || 'America/Chicago';
  const todayYmd = React.useMemo(
    () => getLocalTodayYmd(businessTimezone),
    [businessTimezone],
  );
  const maxAdvanceDays = business?.maxAdvanceDays ?? 90;
  const maxYmd = React.useMemo(
    () => addDaysToYmd(todayYmd, maxAdvanceDays),
    [todayYmd, maxAdvanceDays],
  );

  const requestedServiceId = searchParams.get('serviceId') ?? '';
  const requestedDate = searchParams.get('date') ?? '';
  const requestedSlot = searchParams.get('slot') ?? '';

  const [selectedServiceId, setSelectedServiceId] = React.useState<string>(requestedServiceId);
  const [selectedDate, setSelectedDate] = React.useState<string>(() =>
    requestedDate && isDateWithinBookingWindow(requestedDate, todayYmd, maxAdvanceDays)
      ? requestedDate
      : todayYmd,
  );
  const [selectedSlotUtc, setSelectedSlotUtc] = React.useState<string>(requestedSlot);
  const [customerNotes, setCustomerNotes] = React.useState('');
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Synchronous lock preventing duplicate submissions on fast double-click.
  const submitLockRef = React.useRef(false);
  // Persists a single Idempotency-Key per distinct booking attempt tuple.
  const idempotencyRef = React.useRef<{ fingerprint: string; key: string } | null>(null);

  const activeServices = business?.services ?? [];
  const selectedService =
    activeServices.find((s) => s.id === selectedServiceId) ??
    activeServices.find((s) => s.id === requestedServiceId) ??
    activeServices[0] ??
    null;

  // Keep selectedDate valid once business maxAdvanceDays loads.
  const effectiveDate = isDateWithinBookingWindow(selectedDate, todayYmd, maxAdvanceDays)
    ? selectedDate
    : todayYmd;

  const isOwnListing = business
    ? isOwnBusinessProfile(business, ownerIdentityQuery.data)
    : false;

  const availabilityQuery = useQuery({
    queryKey: ['availability', businessSlug, selectedService?.id, effectiveDate],
    queryFn: ({ signal }) =>
      bookingsApi.getAvailability(businessSlug, selectedService!.id, effectiveDate, signal),
    enabled: Boolean(business && selectedService && !isOwnListing),
    staleTime: 15_000,
    retry: (count, error) =>
      error instanceof ApiClientError && error.status === 400 ? false : count < 1,
  });

  const slots: AvailableSlot[] = availabilityQuery.data?.slots ?? [];
  const selectedSlot =
    slots.find((slot) => slot.startAtUtc === selectedSlotUtc) ?? null;

  const quickDates = React.useMemo(
    () =>
      Array.from({ length: Math.min(QUICK_DAY_COUNT, maxAdvanceDays + 1) }, (_, idx) =>
        addDaysToYmd(todayYmd, idx),
      ),
    [todayYmd, maxAdvanceDays],
  );

  const liveAnnouncement = React.useMemo(() => {
    if (!selectedService) return '';
    if (isOwnListing) return strings.booking.ownBusinessBlocked;
    if (availabilityQuery.isFetching) return strings.booking.loadingSlots;
    if (availabilityQuery.isError) return strings.booking.slotsErrorTitle;
    if (slots.length === 0) return strings.booking.noSlotsTitle;
    return strings.booking.slotsAvailableAnnouncement(slots.length, formatYmdHeading(effectiveDate));
  }, [
    availabilityQuery.isError,
    availabilityQuery.isFetching,
    effectiveDate,
    isOwnListing,
    selectedService,
    slots.length,
  ]);

  const handleSelectService = (serviceId: string) => {
    setSelectedServiceId(serviceId);
    setSelectedSlotUtc('');
    setSubmitError(null);
  };

  const handleSelectDate = (ymd: string) => {
    setSelectedDate(ymd);
    setSelectedSlotUtc('');
    setSubmitError(null);
  };

  const getOrCreateIdempotencyKey = (fingerprint: string): string => {
    if (idempotencyRef.current && idempotencyRef.current.fingerprint === fingerprint) {
      return idempotencyRef.current.key;
    }
    const nextKey = generateIdempotencyKey();
    idempotencyRef.current = { fingerprint, key: nextKey };
    return nextKey;
  };

  const buildLoginRedirectUrl = () => {
    const qs = new URLSearchParams();
    if (selectedService) qs.set('serviceId', selectedService.id);
    if (effectiveDate) qs.set('date', effectiveDate);
    if (selectedSlot) qs.set('slot', selectedSlot.startAtUtc);
    const dest = `${routes.book(businessSlug)}${qs.toString() ? `?${qs.toString()}` : ''}`;
    return `${routes.auth.login}?next=${encodeURIComponent(dest)}`;
  };

  const handleProceedToPayment = async () => {
    if (!business || !selectedService || !selectedSlot) return;
    if (isOwnListing) {
      setSubmitError(strings.booking.ownBusinessBlocked);
      return;
    }
    if (!isAuthenticated) {
      router.push(buildLoginRedirectUrl());
      return;
    }
    if (submitLockRef.current) return;

    submitLockRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);

    const trimmedNotes = customerNotes.trim();
    const fingerprint = `${business.id}:${selectedService.id}:${selectedSlot.startAtUtc}:${trimmedNotes}`;
    const idempotencyKey = getOrCreateIdempotencyKey(fingerprint);

    try {
      const outcome = await bookingsApi.createBooking(
        {
          businessId: business.id,
          serviceId: selectedService.id,
          startAt: selectedSlot.startAtUtc,
          ...(trimmedNotes ? { customerNotes: trimmedNotes } : {}),
        },
        idempotencyKey,
      );

      if (!isAllowedStripeCheckoutUrl(outcome.checkoutUrl)) {
        setSubmitError(strings.booking.invalidCheckoutUrl);
        return;
      }

      // Redirect to Stripe Checkout (TEST mode). Never treat return URL alone as confirmation.
      window.location.assign(outcome.checkoutUrl);
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 409) {
        if (isCheckoutInProgressError(error)) {
          setSubmitError(strings.booking.checkoutInProgressError);
        } else {
          // Slot was taken or hold became stale: reload live availability and clear selection.
          setSubmitError(error.message || strings.booking.slotTakenError);
          setSelectedSlotUtc('');
          idempotencyRef.current = null;
          void queryClient.invalidateQueries({
            queryKey: ['availability', businessSlug, selectedService.id, effectiveDate],
          });
        }
      } else if (error instanceof ApiClientError && error.status === 403) {
        setSubmitError(error.message || strings.booking.ownBusinessBlocked);
      } else if (error instanceof ApiClientError) {
        setSubmitError(error.message || strings.errors.requestFailed);
      } else {
        setSubmitError(strings.errors.generic);
      }
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  if (businessQuery.isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8" aria-busy="true">
        <Skeleton className="mb-4 h-4 w-32" />
        <Skeleton className="h-9 w-72" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            <Skeleton className="h-32 w-full rounded-2xl" />
            <Skeleton className="h-64 w-full rounded-2xl" />
          </div>
          <Skeleton className="h-80 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (businessQuery.isError || !business) {
    const isNotFound =
      businessQuery.error instanceof ApiClientError && businessQuery.error.status === 404;
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 sm:px-6">
        {isNotFound || !business ? (
          <EmptyState
            title={strings.business.notFoundTitle}
            description={strings.business.notFoundText}
            action={
              <Button asChild>
                <Link href={routes.search}>{strings.business.backToSearch}</Link>
              </Button>
            }
          />
        ) : (
          <Alert variant="error" title={strings.business.errorTitle}>
            <p>{strings.business.errorText}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => void businessQuery.refetch()}
            >
              {strings.errorPages.tryAgain}
            </Button>
          </Alert>
        )}
      </div>
    );
  }

  const cancellationCutoffDisplay = selectedSlot
    ? formatInChicagoTime(
        computeCancellationCutoffIso(selectedSlot.startAtUtc, business.cancellationHours),
      )
    : null;

  const canProceed =
    Boolean(selectedService && selectedSlot) &&
    !isOwnListing &&
    !isSubmitting &&
    authStatus !== 'loading';

  const checkoutAction = isOwnListing ? (
                <Button type="button" size="lg" className="w-full" disabled>
                  {strings.business.bookOwnListingDisabled}
                </Button>
              ) : isAuthenticated ? (
                <Button
                  type="button"
                  size="lg"
                  className="w-full"
                  isLoading={isSubmitting}
                  disabled={!canProceed}
                  onClick={() => void handleProceedToPayment()}
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  {isSubmitting
                    ? strings.booking.creatingCheckout
                    : selectedSlot
                      ? strings.booking.proceedToPayment
                      : strings.booking.chooseTimeFirst}
                </Button>
              ) : (
                <Button size="lg" className="w-full" asChild>
                  <Link href={buildLoginRedirectUrl()}>
                    {strings.booking.signInToBook}
                  </Link>
                </Button>
              );

  return (
    <div className="nk-animate-in mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      <Link
        href={routes.business(business.slug)}
        className="inline-flex items-center gap-1.5 rounded text-sm font-medium text-secondary transition-colors hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {strings.booking.backToStudio}
      </Link>

      <header className="mt-4 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="accent">{strings.booking.testModeBadge}</Badge>
          <span className="text-xs text-muted">
            {`${business.city}, ${business.state}`}
          </span>
        </div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          {strings.booking.pageTitle(business.name)}
        </h1>
        <p className="text-sm leading-relaxed text-secondary">{strings.booking.pageSubtitle}</p>
      </header>

      {isOwnListing ? (
        <Alert variant="warning" title={strings.booking.ownBusinessTitle} className="mt-6">
          {strings.booking.ownBusinessBlocked}
        </Alert>
      ) : null}

      <BookingSteps
        hasService={Boolean(selectedService)}
        hasTime={Boolean(selectedSlot)}
        className="mt-6"
      />

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="nk-stagger flex min-w-0 flex-col gap-6">
          {/* Step 1: Service Selection */}
          <section
            id="booking-service"
            aria-labelledby="booking-service-heading"
            className={sectionClass}
          >
            <h2
              id="booking-service-heading"
              className="font-display text-xl font-semibold text-foreground"
            >
              {strings.booking.stepService}
            </h2>
            {activeServices.length === 0 ? (
              <p className="mt-3 text-sm text-secondary">{strings.business.servicesEmpty}</p>
            ) : (
              <div className="mt-4 grid gap-3">
                {activeServices.map((service) => {
                  const isSelected = selectedService?.id === service.id;
                  return (
                    <button
                      key={service.id}
                      type="button"
                      disabled={isOwnListing}
                      onClick={() => handleSelectService(service.id)}
                      aria-pressed={isSelected}
                      className={`flex w-full items-start justify-between gap-4 rounded-2xl border p-4 text-left transition-[color,background-color,border-color,box-shadow,transform] duration-200 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-60 ${
                        isSelected
                          ? 'border-brand bg-brand-soft/60 shadow-nk-md ring-1 ring-brand'
                          : 'border-border bg-surface hover:border-brand hover:shadow-nk-sm'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-base font-semibold text-foreground">
                            {service.name}
                          </span>
                          {isSelected ? (
                            <CheckCircle2
                              className="h-4 w-4 shrink-0 text-brand"
                              aria-hidden="true"
                            />
                          ) : null}
                        </div>
                        {service.description ? (
                          <p className="mt-1 text-sm text-secondary line-clamp-2">
                            {service.description}
                          </p>
                        ) : null}
                        <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatDurationMinutes(service.durationMinutes)}
                        </p>
                      </div>
                      <span className="shrink-0 text-base font-semibold text-foreground tabular-nums">
                        {formatUsdFromCents(service.priceCents)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Step 2: Date & Time Selection */}
          <section
            id="booking-time"
            aria-labelledby="booking-datetime-heading"
            className={sectionClass}
          >
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2
                  id="booking-datetime-heading"
                  className="font-display text-xl font-semibold text-foreground"
                >
                  {strings.booking.stepDateTime}
                </h2>
                <p className="mt-1 text-xs text-muted">
                  {strings.booking.advanceWindowHint(
                    business.maxAdvanceDays,
                    formatTimezone(business.timezone),
                  )}
                </p>
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor="booking-date-input" className="text-xs text-secondary">
                  {strings.booking.pickDateLabel}
                </Label>
                <Input
                  id="booking-date-input"
                  type="date"
                  min={todayYmd}
                  max={maxYmd}
                  value={effectiveDate}
                  disabled={isOwnListing || !selectedService}
                  onChange={(event) => {
                    if (event.target.value) handleSelectDate(event.target.value);
                  }}
                  className="h-11 w-[180px]"
                />
              </div>
            </div>

            <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
              {quickDates.map((ymd) => {
                const chip = formatYmdChip(ymd);
                const isActive = ymd === effectiveDate;
                return (
                  <button
                    key={ymd}
                    type="button"
                    disabled={isOwnListing || !selectedService}
                    onClick={() => handleSelectDate(ymd)}
                    aria-pressed={isActive}
                    className={`flex min-w-[68px] shrink-0 flex-col items-center rounded-xl border px-3 py-2.5 text-center transition-[color,background-color,background-position,border-color,box-shadow,transform] duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-50 ${
                      isActive
                        ? 'nk-brand-fill border-brand text-brand-foreground shadow-nk-sm'
                        : 'border-border bg-surface text-foreground hover:border-brand hover:bg-brand-soft/40'
                    }`}
                  >
                    <span className={`text-[11px] font-medium ${isActive ? 'text-brand-foreground' : 'text-muted'}`}>
                      {chip.weekday}
                    </span>
                    <span className="mt-0.5 text-lg font-semibold tabular-nums leading-tight">
                      {chip.day}
                    </span>
                    <span className={`text-[11px] ${isActive ? 'text-brand-foreground' : 'text-secondary'}`}>
                      {chip.month}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5">
              <p className="mb-3 flex items-center gap-2 text-sm font-medium text-foreground">
                <Calendar className="h-4 w-4 text-brand" aria-hidden="true" />
                {formatYmdHeading(effectiveDate)}
              </p>

              {isOwnListing ? (
                <p className="rounded-xl border border-dashed border-border px-4 py-6 text-sm text-secondary">
                  {strings.booking.ownBusinessBlocked}
                </p>
              ) : !selectedService ? (
                <p className="rounded-xl border border-dashed border-border px-4 py-6 text-sm text-secondary">
                  {strings.booking.selectServiceFirst}
                </p>
              ) : availabilityQuery.isLoading || availabilityQuery.isFetching ? (
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5" aria-busy="true">
                  {Array.from({ length: 8 }).map((_, idx) => (
                    <Skeleton key={idx} className="h-11 rounded-xl" />
                  ))}
                </div>
              ) : availabilityQuery.isError ? (
                <Alert variant="error" title={strings.booking.slotsErrorTitle}>
                  <p>
                    {availabilityQuery.error instanceof ApiClientError
                      ? availabilityQuery.error.message
                      : strings.booking.slotsErrorText}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    onClick={() => void availabilityQuery.refetch()}
                  >
                    {strings.errorPages.tryAgain}
                  </Button>
                </Alert>
              ) : slots.length === 0 ? (
                <EmptyState
                  title={strings.booking.noSlotsTitle}
                  description={strings.booking.noSlotsText}
                />
              ) : (
                <div key={effectiveDate} className="nk-stagger flex flex-col gap-5">
                  {groupSlotsByDayPart(slots, businessTimezone).map((group) => (
                    <div key={group.part}>
                      <h3 className="mb-2 text-sm font-semibold text-secondary">
                        {strings.booking.dayParts[group.part]}
                      </h3>
                      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
                        {group.slots.map((slot) => {
                          const isSelected = selectedSlot?.startAtUtc === slot.startAtUtc;
                          return (
                            <button
                              key={slot.startAtUtc}
                              type="button"
                              onClick={() => {
                                setSelectedSlotUtc(slot.startAtUtc);
                                setSubmitError(null);
                              }}
                              aria-pressed={isSelected}
                              className={`h-11 rounded-xl border px-2 text-sm font-semibold tabular-nums transition-[color,background-color,background-position,border-color,box-shadow,transform] duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                                isSelected
                                  ? 'nk-brand-fill border-brand text-brand-foreground shadow-nk-sm'
                                  : 'border-border bg-surface text-foreground hover:border-brand hover:bg-brand-soft/50 hover:text-brand'
                              }`}
                            >
                              {slot.displayTime}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Step 3: Optional Customer Notes */}
          <section aria-labelledby="booking-notes-heading" className={sectionClass}>
            <div className="flex items-baseline justify-between gap-2">
              <Label
                id="booking-notes-heading"
                htmlFor="booking-notes"
                className="font-display text-xl font-semibold text-foreground"
              >
                {strings.booking.stepNotes}
              </Label>
              <span className="text-xs text-muted tabular-nums">
                {`${customerNotes.length}/${MAX_NOTES_LENGTH}`}
              </span>
            </div>
            <Textarea
              id="booking-notes"
              rows={3}
              maxLength={MAX_NOTES_LENGTH}
              disabled={isOwnListing}
              value={customerNotes}
              onChange={(event) => setCustomerNotes(event.target.value)}
              placeholder={strings.booking.notesPlaceholder}
              className="mt-3"
            />
          </section>
        </div>

        {/* Summary & Checkout Card */}
        <aside id="booking-summary" className="scroll-mt-24 lg:sticky lg:top-24 lg:self-start">
          <Card className="p-6">
            <h2 className="font-display text-lg font-semibold text-foreground">
              {strings.booking.summaryHeading}
            </h2>

            <div className="mt-4 space-y-3 border-b border-border pb-4 text-sm">
              <div>
                <p className="font-semibold text-foreground">{business.name}</p>
                <p className="text-xs text-muted">
                  {`${business.addressLine1}, ${business.city}, ${business.state}`}
                </p>
              </div>
              {selectedService ? (
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-foreground">{selectedService.name}</p>
                    <p className="text-xs text-muted">
                      {formatDurationMinutes(selectedService.durationMinutes)}
                    </p>
                  </div>
                  <span className="font-medium text-foreground tabular-nums">
                    {formatUsdFromCents(selectedService.priceCents)}
                  </span>
                </div>
              ) : null}
              <div className="rounded-lg bg-surface-muted/70 px-3 py-2 text-xs text-secondary">
                {selectedSlot ? (
                  <p className="font-medium text-foreground">
                    {`${formatInChicagoTime(selectedSlot.startAtUtc)} (${formatTimezone(business.timezone)})`}
                  </p>
                ) : (
                  <p>{strings.booking.noSlotSelectedYet}</p>
                )}
              </div>
            </div>

            {selectedService ? (
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex items-center justify-between text-secondary">
                  <dt>{strings.booking.subtotalLabel}</dt>
                  <dd className="tabular-nums">
                    {formatUsdFromCents(selectedService.priceCents)}
                  </dd>
                </div>
                <div className="flex items-center justify-between text-secondary">
                  <dt>{strings.booking.platformFeeLabel}</dt>
                  <dd className="tabular-nums">{formatUsdFromCents(0)}</dd>
                </div>
                <div className="flex items-center justify-between text-secondary">
                  <dt>{strings.booking.taxLabel}</dt>
                  <dd className="text-xs text-muted">{strings.booking.taxPendingValue}</dd>
                </div>
                <div className="flex items-center justify-between border-t border-border pt-3 text-base font-semibold text-foreground">
                  <dt>{strings.booking.estimatedTotalLabel}</dt>
                  <dd className="tabular-nums">
                    {formatUsdFromCents(selectedService.priceCents)}
                  </dd>
                </div>
              </dl>
            ) : null}

            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              {strings.booking.serverPricingNote}
            </p>

            <div className="mt-4 rounded-xl border border-border bg-surface-muted/50 p-3.5 text-xs leading-relaxed text-secondary">
              <div className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-foreground">
                    {strings.business.cancellationHeading}
                  </p>
                  <p className="mt-1">
                    {strings.business.cancellationSummary(business.cancellationHours)}
                  </p>
                  {cancellationCutoffDisplay ? (
                    <p className="mt-1 font-medium text-foreground">
                      {strings.booking.freeCancelBefore(cancellationCutoffDisplay)}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            {submitError ? (
              <Alert variant="error" className="mt-4">
                {submitError}
              </Alert>
            ) : null}

            <div className="mt-5">
              {checkoutAction}
            </div>

            <p className="mt-3 text-center text-[11px] leading-relaxed text-muted">
              {strings.booking.stripeTestNotice}
            </p>
          </Card>
        </aside>
      </div>

      {/* Phones: the total and the next step stay in view while choosing. */}
      {selectedService && !isOwnListing ? (
        <div className="sticky bottom-0 z-30 -mx-4 mt-6 border-t border-border bg-surface/95 px-4 py-3 shadow-nk-lg backdrop-blur-md sm:-mx-6 sm:px-6 lg:hidden">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-lg font-semibold tabular-nums leading-6 text-foreground">
                {formatUsdFromCents(selectedService.priceCents)}
              </p>
              <p className="truncate text-xs text-secondary">
                {selectedSlot
                  ? formatInChicagoTime(selectedSlot.startAtUtc, {
                      timeZone: businessTimezone,
                      year: undefined,
                    })
                  : selectedService.name}
              </p>
            </div>
            <Button size="md" className="shrink-0" asChild>
              <a href={selectedSlot ? '#booking-summary' : '#booking-time'}>
                {selectedSlot ? strings.booking.reviewAndPay : strings.booking.chooseTime}
              </a>
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
