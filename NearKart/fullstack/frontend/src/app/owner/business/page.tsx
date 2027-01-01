import type { Metadata } from 'next';
import { OwnerBusinessManager } from '@/components/owner/owner-business-manager';
import { OwnerShell } from '@/components/owner/owner-shell';
import { strings } from '@/config/strings';

export const metadata: Metadata = {
  title: strings.meta.ownerBusiness,
  robots: { index: false },
};

export default function OwnerBusinessPage() {
  return (
    <OwnerShell>
      <OwnerBusinessManager />
    </OwnerShell>
  );
}
