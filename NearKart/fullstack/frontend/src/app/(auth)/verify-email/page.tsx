import type { Metadata } from 'next';
import { VerifyEmailForm } from '@/components/auth/verify-email-form';
import { strings } from '@/config/strings';

export const metadata: Metadata = {
  title: strings.meta.verifyEmail,
  robots: { index: false },
};

export default function VerifyEmailPage() {
  return <VerifyEmailForm />;
}
