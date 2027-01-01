import type { Metadata } from 'next';
import { OwnerBookingsQueue } from '@/components/owner/owner-bookings-queue';
import { OwnerShell } from '@/components/owner/owner-shell';
import { strings } from '@/config/strings';

export const metadata: Metadata = {
  title: strings.meta.ownerBookings,
  robots: { index: false },
};

export default async function OwnerBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[]; view?: string | string[] }>;
}) {
  const { tab, view } = await searchParams;
  return (
    <OwnerShell>
      <OwnerBookingsQueue
        key={`${String(tab)}:${String(view)}`}
        initialTab={tab === 'payments' ? 'payments' : 'bookings'}
        initialView={typeof view === 'string' ? view : undefined}
      />
    </OwnerShell>
  );
}
