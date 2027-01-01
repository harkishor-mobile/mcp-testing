import type { Metadata } from 'next';
import { CustomerOverview } from '@/components/dashboard/customer-overview';
import { CustomerShell } from '@/components/dashboard/customer-shell';
import { strings } from '@/config/strings';

export const metadata: Metadata = {
  title: strings.meta.customerDashboard,
  robots: { index: false },
};

export default function CustomerDashboardPage() {
  return (
    <CustomerShell>
      <CustomerOverview />
    </CustomerShell>
  );
}
