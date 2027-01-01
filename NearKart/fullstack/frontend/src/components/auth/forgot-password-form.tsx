'use client';

import Link from 'next/link';
import * as React from 'react';
import { AuthCard, authLinkClass } from '@/components/auth/auth-card';
import { FormField } from '@/components/forms/form-field';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { siteConfig } from '@/config/site';
import { strings } from '@/config/strings';
import { useForm } from '@/hooks/use-form';
import { authApi } from '@/lib/api/auth';
import { routes } from '@/lib/routes';
import { validateEmail } from '@/lib/validation';

export function ForgotPasswordForm() {
  const [submitted, setSubmitted] = React.useState(false);
  const form = useForm({
    initialValues: { email: '' },
    validate: ({ email }) => ({ email: validateEmail(email) }),
    onSubmit: async ({ email }) => {
      await authApi.forgotPassword(email.trim());
      setSubmitted(true);
    },
  });

  return (
    <AuthCard
      title={strings.auth.forgotTitle}
      description={siteConfig.emailDeliveryEnabled ? strings.auth.forgotText : undefined}
      footer={
        <Link href={routes.auth.login} className={authLinkClass}>
          {strings.auth.forgotBack}
        </Link>
      }
    >
      {!siteConfig.emailDeliveryEnabled ? (
        <Alert variant="info" title={strings.auth.forgotDeferredTitle}>
          {strings.auth.forgotDeferredText}
        </Alert>
      ) : submitted ? (
        // Worded the same whether or not the account exists, so emails cannot be probed.
        <Alert variant="success" title={strings.auth.forgotSentTitle}>
          {strings.auth.forgotSentText}
        </Alert>
      ) : (
        <form method="post" noValidate onSubmit={form.handleSubmit} className="flex flex-col gap-5">
          {form.formError ? <Alert variant="error">{form.formError}</Alert> : null}
          <FormField label={strings.common.email} type="email" autoComplete="email" {...form.field('email')} />
          <Button type="submit" size="lg" isLoading={form.submitting}>
            {strings.auth.forgotSubmit}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
