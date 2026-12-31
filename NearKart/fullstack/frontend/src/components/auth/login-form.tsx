'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AuthCard, authLinkClass } from '@/components/auth/auth-card';
import { FormField } from '@/components/forms/form-field';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { strings } from '@/config/strings';
import { useAuth } from '@/contexts/auth-context';
import { useForm } from '@/hooks/use-form';
import { withNext } from '@/lib/post-auth-path';
import { routes } from '@/lib/routes';
import { validateEmail } from '@/lib/validation';

export function LoginForm() {
  const { login } = useAuth();
  const next = useSearchParams().get('next');
  const form = useForm({
    initialValues: { email: '', password: '' },
    validate: ({ email, password }) => ({
      email: validateEmail(email),
      password: password ? undefined : strings.validation.passwordRequired,
    }),
    // GuestOnlyRoute navigates away once the session exists.
    onSubmit: async ({ email, password }) => {
      await login({ email: email.trim(), password });
    },
  });

  return (
    <AuthCard
      title={strings.auth.loginTitle}
      description={strings.auth.loginText}
      footer={
        <>
          {strings.auth.loginNewHere}{' '}
          <Link href={withNext(routes.auth.register, next)} className={authLinkClass}>
            {strings.auth.loginCreate}
          </Link>
        </>
      }
    >
      <form method="post" noValidate onSubmit={form.handleSubmit} className="flex flex-col gap-5">
        {form.formError ? <Alert variant="error">{form.formError}</Alert> : null}
        <FormField label={strings.common.email} type="email" autoComplete="email" {...form.field('email')} />
        <div>
          <FormField
            label={strings.common.password}
            type="password"
            autoComplete="current-password"
            {...form.field('password')}
          />
          <p className="mt-3 text-right text-sm">
            <Link href={routes.auth.forgotPassword} className={authLinkClass}>
              {strings.auth.loginForgot}
            </Link>
          </p>
        </div>
        <Button type="submit" size="lg" isLoading={form.submitting}>
          {strings.common.signIn}
        </Button>
        <p className="text-center text-xs leading-relaxed text-muted">
          {strings.auth.loginSessionNote}
        </p>
      </form>
    </AuthCard>
  );
}
