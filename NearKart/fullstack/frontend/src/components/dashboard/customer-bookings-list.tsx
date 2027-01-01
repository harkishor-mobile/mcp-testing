'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import * as React from 'react';
import { BusinessThumb } from '@/components/dashboard/business-thumb';
import { ListPagination } from '@/components/dashboard/list-pagination';
import { LoadError } from '@/components/dashboard/load-error';
import { BookingStatusBadge, PaymentStatusBadge } from '@/components/dashboard/status-badges';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { strings } from '@/config/strings';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { customerBookingsApi } from '@/lib/api/dashboard';
import {
  customerBookingViews,
  fetchBookingView,
  type CustomerBookingViewKey,
} from '@/lib/booking-views';
import { formatDurationMinutes, formatInChicagoTime, formatUsdFromCents } from '@/lib/formatters';
import { routes } from '@/lib/routes';

const PAGE_SIZE = 12;

const tabs: ReadonlyArray<{ key: CustomerBookingViewKey; label: string }> = [
  { key: 'upcoming', label: strings.dashboard.tabUpcoming },
  { key: 'pending', label: strings.dashboard.tabPending },
  { key: 'past', label: strings.dashboard.tabPast },
  { key: 'cancelled', label: strings.dashboard.tabCancelled },
];

export function CustomerBookingsList() {
  // The open tab lives in the address, so dashboard cards can link to it and Back returns to it.
  const requestedTab = useSearchParams().get('tab');
  const tab = tabs.find((item) => item.key === requestedTab)?.key ?? 'upcoming';
  const [searchInput, setSearchInput] = React.useState('');
  const [page, setPage] = React.useState(1);
  const search = useDebouncedValue(searchInput.trim(), 300);

  const query = useQuery({
    queryKey: ['customer-bookings', 'list', tab, page, search],
    queryFn: ({ signal }) =>
      fetchBookingView(
        customerBookingsApi.listMyBookings,
        customerBookingViews[tab],
        { page, limit: PAGE_SIZE, search },
        signal,
      ),
    // Keep rows while paging or searching, but never show one tab's bookings under another.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[2] === tab ? keepPreviousData(previous) : undefined,
  });

  const items = query.data?.items ?? [];

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => {
        window.history.replaceState(null, '', `?tab=${value}`);
        setPage(1);
      }}
      className="flex flex-col gap-6"
    >
      <header>
        <h2 className="font-display text-3xl font-semibold tracking-tight text-foreground">
          {strings.dashboard.bookingsTitle}
        </h2>
        <p className="mt-1 text-sm text-secondary">{strings.dashboard.bookingsSubtitle}</p>
      </header>

      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <TabsList
          aria-label={strings.dashboard.tabsLabel}
          className="grid h-auto w-full grid-cols-2 sm:inline-flex sm:w-fit"
        >
          {tabs.map(({ key, label }) => (
            <TabsTrigger key={key} value={key} className="h-11 px-3 sm:h-9 sm:px-4 pointer-coarse:h-11">
              {label}
            </TabsTrigger>
          ))}
        </TabsList>

        <div className="relative w-full xl:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
            maxLength={100}
            placeholder={strings.dashboard.searchPlaceholder}
            aria-label={strings.dashboard.searchPlaceholder}
            className="pl-9"
          />
        </div>
      </div>

      <TabsContent value={tab} className="mt-0 flex flex-col gap-6">
        {query.isPending ? (
          <div className="space-y-3" aria-busy="true">
            {[1, 2, 3].map((k) => (
              <Skeleton key={k} className="h-28 w-full rounded-2xl" />
            ))}
          </div>
        ) : query.isError ? (
          <LoadError
            title={strings.dashboard.loadErrorTitle}
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            title={strings.dashboard.emptyTabs[tab].title}
            description={strings.dashboard.emptyTabs[tab].text}
            action={
              <Button variant="outline" asChild>
                <Link href={routes.search}>{strings.footer.exploreStudios}</Link>
              </Button>
            }
          />
        ) : (
          <ul className="nk-stagger grid gap-3">
            {items.map((booking) => (
              <li key={booking.id}>
                <Card className="nk-lift flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 items-start gap-4">
                    <BusinessThumb slug={booking.businessSlug} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <BookingStatusBadge status={booking.status} />
                        <PaymentStatusBadge status={booking.payment?.status} />
                      </div>
                      <h3 className="mt-2 break-words text-base font-semibold text-foreground">
                        {booking.serviceNameSnapshot}
                      </h3>
                      <p className="mt-0.5 text-sm text-secondary">
                        {`${booking.businessName ?? strings.dashboard.studioFallback} · ${formatDurationMinutes(booking.serviceDurationMinutesSnapshot)}`}
                      </p>
                      <p className="mt-0.5 text-sm text-secondary">
                        {formatInChicagoTime(booking.startAt, { timeZone: booking.timezone })}
                      </p>
                      <p className="mt-1 font-mono text-xs text-muted">{booking.bookingNumber}</p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end">
                    <span className="text-base font-semibold tabular-nums text-foreground">
                      {formatUsdFromCents(booking.totalCents)}
                    </span>
                    <Button
                      variant={tab === 'pending' ? 'accent' : 'outline'}
                      size="sm"
                      asChild
                    >
                      <Link href={routes.dashboard.booking(booking.id)}>
                        {tab === 'pending'
                          ? strings.dashboard.reviewAndPay
                          : strings.dashboard.viewDetails}
                      </Link>
                    </Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}

        {query.data ? (
          <ListPagination
            page={query.data.page}
            totalPages={query.data.totalPages}
            onPageChange={setPage}
          />
        ) : null}
      </TabsContent>
    </Tabs>
  );
}
