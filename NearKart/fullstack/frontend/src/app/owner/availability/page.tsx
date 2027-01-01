import type { Metadata } from 'next';
import { OwnerAvailabilityManager } from '@/components/owner/owner-availability-manager';
import { OwnerShell } from '@/components/owner/owner-shell';
import { strings } from '@/config/strings';

export const metadata: Metadata = {
  title: strings.meta.ownerAvailability,
  robots: { index: false },
};

export default function OwnerAvailabilityPage() {
  return (
    <OwnerShell>
      <OwnerAvailabilityManager />
    </OwnerShell>
  );
}
