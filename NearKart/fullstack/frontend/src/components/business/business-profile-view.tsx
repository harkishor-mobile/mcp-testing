'use client';

import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  BadgeCheck,
  CalendarClock,
  Clock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
} from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';
import { BusinessGallery } from '@/components/business/business-gallery';
import { BusinessReviews } from '@/components/business/business-reviews';
import { AppLink } from '@/components/layout/app-link';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { strings } from '@/config/strings';
import { useAuth } from '@/contexts/auth-context';
import { ApiClientError } from '@/lib/api-client';
import { discoveryApi } from '@/lib/api/discovery';
import {
  formatTime24To12,
  getTodayChicagoWeekday,
  groupServicesByCategory,
  isOwnBusinessProfile,
  sortWeeklyHours,
} from '@/lib/business-helpers';
import { formatDurationMinutes, formatUsdFromCents, formatTimezone } from '@/lib/formatters';
import { routes } from '@/lib/routes';
import type { PublicBusinessProfile } from '@/types/discovery';

export function BusinessProfileView({
  slug,
  initialProfile,
}: {
  slug: string;
  initialProfile: PublicBusinessProfile | null;
}) {
  const { user, isAuthenticated } = useAuth();

  const profileQuery = useQuery({
    queryKey: ['business-profile', slug],
    queryFn: ({ signal }) => discoveryApi.getBusinessBySlug(slug, signal),
    initialData: initialProfile ?? undefined,
    retry: (count, error) =>
      error instanceof ApiClientError && error.status === 404 ? false : count < 2,
  });

  // Check signed-in BUSINESS_OWNER's own listing so Book CTA is disabled (ADR-12).
  const ownerIdentityQuery = useQuery({
    queryKey: ['my-business-identity', user?.id],
    queryFn: ({ signal }) => discoveryApi.getMyBusinessIdentity(signal),
    enabled: isAuthenticated && user?.role === 'BUSINESS_OWNER',
    retry: false,
    staleTime: 60 * 1000,
  });

  if (profileQuery.isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8" aria-busy="true">
        <Skeleton className="mb-4 h-4 w-28" />
        <Skeleton className="h-10 w-2/3 max-w-lg" />
        <Skeleton className="mt-6 aspect-[16/7] w-full rounded-2xl" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
          <div className="space-y-4">
            <Skeleton className="h-24 w-full rounded-2xl" />
            <Skeleton className="h-24 w-full rounded-2xl" />
          </div>
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (profileQuery.isError) {
    const isNotFound =
      profileQuery.error instanceof ApiClientError && profileQuery.error.status === 404;
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 sm:px-6">
        {isNotFound ? (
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
              onClick={() => void profileQuery.refetch()}
            >
              {strings.errorPages.tryAgain}
            </Button>
          </Alert>
        )}
      </div>
    );
  }

  const business = profileQuery.data;
  if (!business) return null;

  const isOwnListing = isOwnBusinessProfile(business, ownerIdentityQuery.data);
  const serviceGroups = groupServicesByCategory(business.services);
  const weeklyHours = sortWeeklyHours(business.hours);
  const todayWeekday = getTodayChicagoWeekday();
  const minPriceCents =
    business.services.length > 0
      ? Math.min(...business.services.map((service) => service.priceCents))
      : null;

  const formattedStreet = business.addressLine2
    ? `${business.addressLine1}, ${business.addressLine2}`
    : business.addressLine1;

  return (
    <div className="nk-animate-in pb-24 lg:pb-12">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Link
          href={routes.search}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-secondary transition-colors hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {strings.business.backToSearch}
        </Link>

        <header className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {business.isVerified ? (
                <Badge variant="brand">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {strings.business.verifiedBadge}
                </Badge>
              ) : null}
              {business.categories.map((cat) => (
                <Badge key={cat.id} variant="neutral">
                  {cat.name}
                </Badge>
              ))}
            </div>

            <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              {business.name}
            </h1>

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-secondary">
              <span className="inline-flex items-center gap-1 font-medium text-foreground">
                <Star className="h-4 w-4 fill-accent text-accent" aria-hidden="true" />
                {business.reviewCount > 0
                  ? business.averageRating.toFixed(1)
                  : strings.discovery.noRatingYet}
              </span>
              {business.reviewCount > 0 ? (
                <a href="#reviews-heading" className="underline-offset-4 hover:underline">
                  {strings.discovery.reviewCount(business.reviewCount)}
                </a>
              ) : null}
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                {`${business.city}, ${business.state}`}
              </span>
            </div>
          </div>
        </header>

        <div className="mt-6">
          <BusinessGallery businessName={business.name} images={business.images} />
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_340px]">
          <div className="flex min-w-0 flex-col gap-12">
            <section>
              <p className="text-base leading-relaxed text-secondary">{business.description}</p>
            </section>

            {isOwnListing ? (
              <Alert variant="warning">{strings.business.ownListingNote}</Alert>
            ) : null}

            <section id="services" aria-labelledby="services-heading" className="scroll-mt-24">
              <h2
                id="services-heading"
                className="font-display text-2xl font-semibold text-foreground"
              >
                {strings.business.servicesHeading}
              </h2>

              {serviceGroups.length === 0 ? (
                <p className="mt-4 text-sm text-secondary">{strings.business.servicesEmpty}</p>
              ) : (
                <div className="mt-6 flex flex-col gap-8">
                  {serviceGroups.map((group) => (
                    <div key={group.categoryId}>
                      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted">
                        {group.categoryName}
                      </h3>
                      <div className="flex flex-col gap-3">
                        {group.services.map((service) => (
                          <Card
                            key={service.id}
                            className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                          >
                            <div className="min-w-0">
                              <p className="text-base font-semibold text-foreground">
                                {service.name}
                              </p>
                              {service.description ? (
                                <p className="mt-1 text-sm leading-relaxed text-secondary">
                                  {service.description}
                                </p>
                              ) : null}
                              <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted">
                                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                                {formatDurationMinutes(service.durationMinutes)}
                              </p>
                            </div>

                            <div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end">
                              <span className="text-base font-semibold text-foreground tabular-nums">
                                {formatUsdFromCents(service.priceCents)}
                              </span>
                              {isOwnListing ? (
                                <Button type="button" size="sm" variant="outline" disabled>
                                  {strings.business.bookOwnListingDisabled}
                                </Button>
                              ) : (
                                <Button size="sm" asChild>
                                  <AppLink href={routes.book(business.slug, service.id)}>
                                    {strings.business.bookCta}
                                  </AppLink>
                                </Button>
                              )}
                            </div>
                          </Card>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <BusinessReviews
              slug={business.slug}
              averageRating={business.averageRating}
              reviewCount={business.reviewCount}
            />
          </div>

          <aside className="flex flex-col gap-5 lg:sticky lg:top-24 lg:self-start">
            <Card className="p-5">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    {strings.business.cancellationHeading}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-secondary">
                    {strings.business.cancellationSummary(business.cancellationHours)}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">
                    {strings.business.cancellationLateRule(business.cancellationHours)}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">
                    {strings.business.cancellationOwnerRule}
                  </p>
                  <Link
                    href={routes.policies.cancellation}
                    className="mt-2.5 inline-block text-xs font-semibold text-brand underline-offset-4 hover:underline"
                  >
                    {strings.business.cancellationLink}
                  </Link>
                </div>
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="text-sm font-semibold text-foreground">
                {strings.business.hoursHeading}
              </h2>
              <p className="mt-1 text-xs text-muted">
                {strings.business.hoursTimezoneNote(formatTimezone(business.timezone))}
              </p>
              <dl className="mt-4 flex flex-col gap-2 text-sm">
                {weeklyHours.map((item) => {
                  const isToday = item.dayOfWeek === todayWeekday;
                  const dayLabel = strings.business.dayNames[item.dayOfWeek] ?? '';
                  return (
                    <div
                      key={item.dayOfWeek}
                      className={
                        isToday
                          ? 'flex items-center justify-between rounded-lg bg-brand-soft/60 px-2.5 py-1.5 font-medium text-foreground'
                          : 'flex items-center justify-between px-2.5 py-0.5 text-secondary'
                      }
                    >
                      <dt className="flex items-center gap-2">
                        <span>{dayLabel}</span>
                        {isToday ? (
                          <Badge variant="brand" className="px-1.5 py-0 text-[10px]">
                            {strings.business.todayBadge}
                          </Badge>
                        ) : null}
                      </dt>
                      <dd className="tabular-nums">
                        {item.isClosed || !item.openTime || !item.closeTime
                          ? strings.business.closed
                          : `${formatTime24To12(item.openTime)} – ${formatTime24To12(item.closeTime)}`}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </Card>

            <Card className="p-5">
              <h2 className="text-sm font-semibold text-foreground">
                {strings.business.contactHeading}
              </h2>
              <div className="mt-3 flex flex-col gap-2.5 text-sm text-secondary">
                <p className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                  <span>
                    {formattedStreet}
                    <br />
                    {`${business.city}, ${business.state} ${business.postalCode}`}
                  </span>
                </p>
                <p className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                  <a href={`tel:${business.phone}`} className="hover:text-foreground hover:underline">
                    {business.phone}
                  </a>
                </p>
                <p className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                  <a
                    href={`mailto:${business.email}`}
                    className="break-all hover:text-foreground hover:underline"
                  >
                    {business.email}
                  </a>
                </p>
              </div>
              <div className="mt-4 border-t border-border pt-4">
                <p className="flex items-center gap-2 text-xs text-muted">
                  <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {`${strings.business.schedulingLead(business.minLeadTimeMinutes)} · ${strings.business.schedulingWindow(business.maxAdvanceDays)}`}
                  </span>
                </p>
              </div>
            </Card>
          </aside>
        </div>
      </div>

      {minPriceCents !== null ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-4 py-3 shadow-nk-lg backdrop-blur-md lg:hidden">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
            <div>
              <p className="text-xs text-muted">{strings.business.startingAtLabel}</p>
              <p className="text-base font-semibold text-foreground tabular-nums">
                {formatUsdFromCents(minPriceCents)}
              </p>
            </div>
            <Button asChild>
              <a href="#services">{strings.business.selectServiceCta}</a>
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
