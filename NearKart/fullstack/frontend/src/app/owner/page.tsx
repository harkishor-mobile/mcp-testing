import type { Metadata } from 'next';
import { OwnerOverview } from '@/components/owner/owner-overview';
import { OwnerShell } from '@/components/owner/owner-shell';
import { strings } from '@/config/strings';

export const metadata: Metadata = {
  title: strings.meta.ownerDashboard,
  robots: { index: false },
};

export default function OwnerDashboardPage() {
  return (
    <OwnerShell>
      <OwnerOverview />
    </OwnerShell>
  );
}
