import type { Metadata } from 'next';
import * as React from 'react';
import { CheckoutResultView } from '@/components/booking/checkout-result-view';
import { Skeleton } from '@/components/ui/skeleton';
import { strings } from '@/config/strings';

export const metadata: Metadata = {
  title: strings.meta.checkoutResult,
  robots: { index: false, follow: false },
};

export default function CheckoutResultPage() {
  return (
    <React.Suspense
      fallback={
        <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
          <Skeleton className="mx-auto h-16 w-16 rounded-full" />
          <Skeleton className="mx-auto mt-4 h-8 w-64" />
          <Skeleton className="mt-8 h-48 w-full rounded-2xl" />
        </div>
      }
    >
      <CheckoutResultView />
    </React.Suspense>
  );
}
