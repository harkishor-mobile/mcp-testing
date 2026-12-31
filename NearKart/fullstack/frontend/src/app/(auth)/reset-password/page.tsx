import type { Metadata } from 'next';
import { ResetPasswordForm } from '@/components/auth/reset-password-form';
import { strings } from '@/config/strings';

export const metadata: Metadata = {
  title: strings.meta.resetPassword,
  robots: { index: false },
  // The reset token is in the URL; never pass it on in a Referer header.
  referrer: 'no-referrer',
};

export default function ResetPasswordPage() {
  return <ResetPasswordForm />;
}
