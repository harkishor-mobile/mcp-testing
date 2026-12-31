import type { Metadata } from 'next';
import { AccountSecurity } from '@/components/auth/account-security';
import { ProtectedRoute } from '@/components/auth/route-guard';
import { strings } from '@/config/strings';

export const metadata: Metadata = {
  title: strings.meta.accountSecurity,
  robots: { index: false },
};

export default function OwnerProfilePage() {
  return (
    <ProtectedRoute allowedRoles={['BUSINESS_OWNER']}>
      <AccountSecurity />
    </ProtectedRoute>
  );
}
