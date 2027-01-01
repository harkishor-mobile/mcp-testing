import type { Metadata } from 'next';
import * as React from 'react';
import { BookingFlow } from '@/components/booking/booking-flow';
import { Skeleton } from '@/components/ui/skeleton';
import { strings } from '@/config/strings';
import { fetchServerBusinessBySlug } from '@/lib/api/discovery';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ businessSlug: string }>;
}): Promise<Metadata> {
  const { businessSlug } = await params;
  const business = await fetchServerBusinessBySlug(businessSlug);
  return {
    title: business ? strings.booking.pageTitle(business.name) : strings.meta.booking,
    robots: { index: false, follow: false },
  };
}

export default async function BookBusinessPage({
  params,
}: {
  params: Promise<{ businessSlug: string }>;
}) {
  const { businessSlug } = await params;
  const business = await fetchServerBusinessBySlug(businessSlug);

  return (
    <React.Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="mt-6 h-80 w-full rounded-2xl" />
        </div>
      }
    >
      <BookingFlow businessSlug={businessSlug} initialBusiness={business} />
    </React.Suspense>
  );
}
