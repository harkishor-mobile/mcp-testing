import type { Metadata } from 'next';
import { CustomerBookingDetail } from '@/components/dashboard/customer-booking-detail';
import { CustomerShell } from '@/components/dashboard/customer-shell';
import { strings } from '@/config/strings';

export const metadata: Metadata = {
  title: strings.meta.customerBookingDetail,
  robots: { index: false },
};

export default async function CustomerBookingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <CustomerShell>
      <CustomerBookingDetail bookingId={id} />
    </CustomerShell>
  );
}
