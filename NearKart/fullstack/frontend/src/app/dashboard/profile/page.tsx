import type { Metadata } from 'next';
import { CustomerShell } from '@/components/dashboard/customer-shell';
import { ProfileSettings } from '@/components/dashboard/profile-settings';
import { strings } from '@/config/strings';

export const metadata: Metadata = {
  title: strings.meta.accountSecurity,
  robots: { index: false },
};

export default function CustomerProfilePage() {
  return (
    <CustomerShell>
      <ProfileSettings />
    </CustomerShell>
  );
}
