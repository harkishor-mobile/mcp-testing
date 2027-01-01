'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import * as React from 'react';
import { ListPagination } from '@/components/dashboard/list-pagination';
import { BookingStatusBadge, PaymentStatusBadge } from '@/components/dashboard/status-badges';
import {
  OwnerBookingActionDialog,
  type OwnerBookingAction,
} from '@/components/owner/owner-booking-action-dialog';
import { OwnerBookingDetailDialog } from '@/components/owner/owner-booking-detail-dialog';
import { OwnerLoadError } from '@/components/owner/owner-load-error';
import { OwnerPaymentHistory } from '@/components/owner/owner-payment-history';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { strings } from '@/config/strings';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useNow } from '@/hooks/use-now';
import { ownerApi } from '@/lib/api/dashboard';
import { fetchBookingView, ownerBookingViews, type OwnerBookingViewKey } from '@/lib/booking-views';
import {
  canOwnerCancelBooking,
  canOwnerMarkCompleted,
  canOwnerMarkNoShow,
  noShowAvailableAtIso,
} from '@/lib/dashboard-helpers';
import { formatDurationMinutes, formatInChicagoTime, formatUsdFromCents } from '@/lib/formatters';
import type { BookingView } from '@/types/booking';

const PAGE_SIZE = 12;
const viewKeys = Object.keys(ownerBookingViews) as OwnerBookingViewKey[];

/** Explains why a confirmed booking that already started cannot be completed or no-showed yet. */
function pendingActionHint(booking: BookingView, nowMs: number): string | null {
  if (booking.status !== 'CONFIRMED' || nowMs < Date.parse(booking.startAt)) return null;
  const format = (value: string) => formatInChicagoTime(value, { timeZone: booking.timezone });
  if (!canOwnerMarkNoShow(booking, nowMs)) {
    return strings.owner.noShowAvailableAt(format(noShowAvailableAtIso(booking.startAt)));
  }
  if (!canOwnerMarkCompleted(booking, nowMs)) {
    return strings.owner.completeAvailableAt(format(booking.endAt));
  }
  return null;
}

export function OwnerBookingsQueue({
  initialTab = 'bookings',
  initialView,
}: {
  initialTab?: 'bookings' | 'payments';
  initialView?: string;
}) {
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h2 className="font-display text-3xl font-semibold text-foreground">
          {strings.owner.bookingsTitle}
        </h2>
        <p className="mt-1 text-sm text-secondary">{strings.owner.bookingsSubtitle}</p>
      </header>
      <Tabs defaultValue={initialTab}>
        <TabsList aria-label={strings.owner.sectionsLabel} className="pointer-coarse:h-auto">
          <TabsTrigger value="bookings" className="pointer-coarse:h-11">
            {strings.owner.tabBookings}
          </TabsTrigger>
          <TabsTrigger value="payments" className="pointer-coarse:h-11">
            {strings.owner.tabPayments}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="bookings" className="mt-6">
          <BookingsPanel initialView={initialView} />
        </TabsContent>
        <TabsContent value="payments" className="mt-6">
          <OwnerPaymentHistory />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function BookingsPanel({ initialView }: { initialView?: string }) {
  const [view, setView] = React.useState<OwnerBookingViewKey>(
    () => viewKeys.find((key) => key === initialView) ?? 'upcoming',
  );
  const [searchInput, setSearchInput] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [action, setAction] = React.useState<OwnerBookingAction | null>(null);
  const [detail, setDetail] = React.useState<BookingView | null>(null);
  const nowMs = useNow();
  const search = useDebouncedValue(searchInput.trim(), 300);

  const query = useQuery({
    queryKey: ['owner-bookings', 'list', view, page, search],
    queryFn: ({ signal }) =>
      fetchBookingView(
        ownerApi.listOwnerBookings,
        ownerBookingViews[view],
        { page, limit: PAGE_SIZE, search },
        signal,
      ),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[2] === view ? keepPreviousData(previous) : undefined,
  });

  const items = query.data?.items ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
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
            placeholder={strings.owner.searchPlaceholder}
            aria-label={strings.owner.searchPlaceholder}
            className="pl-9"
          />
        </div>
        <Select
          value={view}
          onValueChange={(value) => {
            setView(value as OwnerBookingViewKey);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-52" aria-label={strings.owner.filterLabel}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {viewKeys.map((key) => (
              <SelectItem key={key} value={key} className="pointer-coarse:min-h-11">
                {strings.owner.views[key]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {query.isPending ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2, 3].map((k) => (
            <Skeleton key={k} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : query.isError ? (
        <OwnerLoadError
          title={strings.dashboard.loadErrorTitle}
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title={strings.owner.emptyBookingsTitle}
          description={strings.owner.emptyBookingsText}
        />
      ) : (
        <ul className="nk-stagger space-y-3">
          {items.map((booking) => (
            <li key={booking.id}>
              <OwnerBookingCard
                booking={booking}
                nowMs={nowMs}
                onAction={setAction}
                onViewDetails={setDetail}
              />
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

      {action ? <OwnerBookingActionDialog action={action} onClose={() => setAction(null)} /> : null}
      {detail ? (
        <OwnerBookingDetailDialog booking={detail} onClose={() => setDetail(null)} />
      ) : null}
    </div>
  );
}

function OwnerBookingCard({
  booking,
  nowMs,
  onAction,
  onViewDetails,
}: {
  booking: BookingView;
  nowMs: number | null;
  onAction: (action: OwnerBookingAction) => void;
  onViewDetails: (booking: BookingView) => void;
}) {
  const hint = nowMs === null ? null : pendingActionHint(booking, nowMs);

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <BookingStatusBadge status={booking.status} />
            <PaymentStatusBadge status={booking.payment?.status} />
          </div>
          <h3 className="mt-2 break-words text-base font-semibold text-foreground">
            {booking.serviceNameSnapshot}
          </h3>
          <p className="mt-0.5 text-sm text-secondary">
            {`${formatInChicagoTime(booking.startAt, { timeZone: booking.timezone })} · ${formatDurationMinutes(booking.serviceDurationMinutesSnapshot)}`}
          </p>
          <p className="mt-1 font-mono text-xs text-muted">{booking.bookingNumber}</p>
          {booking.customerNotes ? (
            <p className="mt-2 line-clamp-2 break-words text-xs text-secondary">
              {`${strings.owner.customerNotesLabel}: ${booking.customerNotes}`}
            </p>
          ) : null}
        </div>
        <span className="shrink-0 text-lg font-semibold tabular-nums text-foreground">
          {formatUsdFromCents(booking.totalCents)}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <Button type="button" size="sm" variant="outline" onClick={() => onViewDetails(booking)}>
          {strings.dashboard.viewDetails}
        </Button>
        {nowMs !== null && canOwnerMarkCompleted(booking, nowMs) ? (
          <Button type="button" size="sm" onClick={() => onAction({ type: 'complete', booking })}>
            {strings.owner.markCompleted}
          </Button>
        ) : null}
        {nowMs !== null && canOwnerMarkNoShow(booking, nowMs) ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onAction({ type: 'noShow', booking })}
          >
            {strings.owner.markNoShow}
          </Button>
        ) : null}
        {canOwnerCancelBooking(booking) ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="text-danger hover:text-danger"
            onClick={() => onAction({ type: 'cancel', booking })}
          >
            {strings.owner.cancelOwnerAction}
          </Button>
        ) : null}
        {hint ? <p className="text-xs text-muted">{hint}</p> : null}
      </div>
    </Card>
  );
}
