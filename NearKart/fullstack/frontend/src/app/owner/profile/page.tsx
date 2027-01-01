import type { Metadata } from 'next';
import { ProfileSettings } from '@/components/dashboard/profile-settings';
import { OwnerShell } from '@/components/owner/owner-shell';
import { strings } from '@/config/strings';

export const metadata: Metadata = {
  title: strings.meta.accountSecurity,
  robots: { index: false },
};

export default function OwnerProfilePage() {
  return (
    <OwnerShell>
      <ProfileSettings />
    </OwnerShell>
  );
}
