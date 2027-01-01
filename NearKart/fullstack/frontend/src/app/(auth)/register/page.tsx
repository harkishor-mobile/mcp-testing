import type { Metadata } from 'next';
import { RegisterForm } from '@/components/auth/register-form';
import { GuestOnlyRoute } from '@/components/auth/route-guard';
import { strings } from '@/config/strings';

export const metadata: Metadata = {
  title: strings.meta.register,
};

export default function RegisterPage() {
  return (
    <GuestOnlyRoute redirectUnverifiedToVerify>
      <RegisterForm />
    </GuestOnlyRoute>
  );
}
