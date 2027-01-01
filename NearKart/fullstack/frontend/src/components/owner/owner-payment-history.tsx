'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import * as React from 'react';
import { ListPagination } from '@/components/dashboard/list-pagination';
import { OwnerLoadError } from '@/components/owner/owner-load-error';
import { OwnerPaymentList } from '@/components/owner/owner-payment-list';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { strings } from '@/config/strings';
import { ownerApi } from '@/lib/api/dashboard';

const PAGE_SIZE = 20;

/** There is no payments endpoint, so the records come from the owner's bookings. */
export function OwnerPaymentHistory() {
  const [page, setPage] = React.useState(1);
  const query = useQuery({
    queryKey: ['owner-bookings', 'payments', page],
    queryFn: ({ signal }) =>
      ownerApi.listOwnerBookings(
        { page, limit: PAGE_SIZE, sortBy: 'startAt', sortOrder: 'desc' },
        signal,
      ),
    placeholderData: keepPreviousData,
  });

  if (query.isPending) {
    return <Skeleton className="h-64 w-full rounded-2xl" aria-busy="true" />;
  }
  if (query.isError) {
    return (
      <OwnerLoadError
        title={strings.dashboard.loadErrorTitle}
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    );
  }
  if (query.data.total === 0) {
    return (
      <EmptyState
        title={strings.owner.paymentsEmptyTitle}
        description={strings.owner.paymentsEmptyText}
      />
    );
  }
  return (
    <div className="nk-animate-in flex flex-col gap-6">
      <p className="text-sm text-secondary">{strings.owner.paymentsIntro}</p>
      <Card className="px-5 py-1">
        <OwnerPaymentList bookings={query.data.items} />
      </Card>
      <ListPagination
        page={query.data.page}
        totalPages={query.data.totalPages}
        onPageChange={setPage}
      />
    </div>
  );
}
