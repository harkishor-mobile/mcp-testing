import type { Metadata } from 'next';
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';
import { GuestOnlyRoute } from '@/components/auth/route-guard';
import { strings } from '@/config/strings';

export const metadata: Metadata = {
  title: strings.meta.forgotPassword,
};

export default function ForgotPasswordPage() {
  return (
    <GuestOnlyRoute>
      <ForgotPasswordForm />
    </GuestOnlyRoute>
  );
}
