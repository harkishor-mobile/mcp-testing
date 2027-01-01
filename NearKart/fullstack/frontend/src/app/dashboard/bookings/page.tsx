import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CustomerBookingsList } from '@/components/dashboard/customer-bookings-list';
import { CustomerShell } from '@/components/dashboard/customer-shell';
import { strings } from '@/config/strings';

export const metadata: Metadata = {
  title: strings.meta.customerBookings,
  robots: { index: false },
};

export default function CustomerBookingsPage() {
  return (
    <CustomerShell>
      <Suspense>
        <CustomerBookingsList />
      </Suspense>
    </CustomerShell>
  );
}
