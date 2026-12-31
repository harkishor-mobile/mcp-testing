import type { Metadata } from 'next';
import { LoginForm } from '@/components/auth/login-form';
import { GuestOnlyRoute } from '@/components/auth/route-guard';
import { strings } from '@/config/strings';

export const metadata: Metadata = {
  title: strings.meta.login,
};

export default function LoginPage() {
  return (
    <GuestOnlyRoute>
      <LoginForm />
    </GuestOnlyRoute>
  );
}
