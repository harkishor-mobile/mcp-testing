import type { Metadata } from 'next';
import { OwnerServicesManager } from '@/components/owner/owner-services-manager';
import { OwnerShell } from '@/components/owner/owner-shell';
import { strings } from '@/config/strings';

export const metadata: Metadata = {
  title: strings.meta.ownerServices,
  robots: { index: false },
};

export default function OwnerServicesPage() {
  return (
    <OwnerShell>
      <OwnerServicesManager />
    </OwnerShell>
  );
}
