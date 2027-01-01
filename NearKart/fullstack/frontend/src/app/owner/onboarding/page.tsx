import type { Metadata } from 'next';
import { OwnerOnboarding } from '@/components/owner/owner-onboarding';
import { OwnerShell } from '@/components/owner/owner-shell';
import { strings } from '@/config/strings';

export const metadata: Metadata = {
  title: strings.meta.ownerOnboarding,
  robots: { index: false },
};

export default function OwnerOnboardingPage() {
  return (
    <OwnerShell>
      <OwnerOnboarding />
    </OwnerShell>
  );
}
