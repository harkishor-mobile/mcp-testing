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
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const { tab } = await searchParams;
  return (
    <OwnerShell>
      <OwnerBookingsQueue
        key={String(tab)}
        initialTab={tab === 'payments' ? 'payments' : 'bookings'}
      />
    </OwnerShell>
  );
}
