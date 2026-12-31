'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import * as React from 'react';
import { AuthCard, authLinkClass } from '@/components/auth/auth-card';
import { FormField } from '@/components/forms/form-field';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { strings } from '@/config/strings';
import { useForm } from '@/hooks/use-form';
import { authApi } from '@/lib/api/auth';
import { routes } from '@/lib/routes';
import { validateMatch, validateNewPassword } from '@/lib/validation';

export function ResetPasswordForm() {
  const token = useSearchParams().get('token') ?? '';
  const [done, setDone] = React.useState(false);
  const form = useForm({
    initialValues: { newPassword: '', confirmPassword: '' },
    validate: ({ newPassword, confirmPassword }) => ({
      newPassword: validateNewPassword(newPassword),
      confirmPassword: validateMatch(confirmPassword, newPassword),
    }),
    onSubmit: async ({ newPassword }) => {
      await authApi.resetPassword({ token, newPassword });
      setDone(true);
    },
  });

  if (done) {
    return (
      <AuthCard title={strings.auth.resetDoneTitle}>
        <Alert variant="success">
          {strings.auth.resetDoneText}
        </Alert>
        <Button size="lg" className="mt-6 w-full" asChild>
          <Link href={routes.auth.login}>{strings.common.signIn}</Link>
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title={strings.auth.resetTitle}
      footer={
        <Link href={routes.auth.forgotPassword} className={authLinkClass}>
          {strings.auth.resetNewLink}
        </Link>
      }
    >
      {token.length < 16 ? (
        <Alert variant="error" title={strings.auth.resetInvalidTitle}>
          {strings.auth.resetInvalidText}
        </Alert>
      ) : (
        <form method="post" noValidate onSubmit={form.handleSubmit} className="flex flex-col gap-5">
          {form.formError ? <Alert variant="error">{form.formError}</Alert> : null}
          <FormField
            label={strings.common.newPassword}
            type="password"
            autoComplete="new-password"
            hint={strings.common.passwordHint}
            {...form.field('newPassword')}
          />
          <FormField
            label={strings.common.confirmNewPassword}
            type="password"
            autoComplete="new-password"
            {...form.field('confirmPassword')}
          />
          <Button type="submit" size="lg" isLoading={form.submitting}>
            {strings.common.updatePassword}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
