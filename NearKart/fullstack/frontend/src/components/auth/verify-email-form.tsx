'use client';

import Link from 'next/link';
import * as React from 'react';
import { AuthCard, authLinkClass } from '@/components/auth/auth-card';
import { FormField } from '@/components/forms/form-field';
import { OtpInput } from '@/components/forms/otp-input';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { siteConfig } from '@/config/site';
import { strings } from '@/config/strings';
import { useAuth } from '@/contexts/auth-context';
import { useForm } from '@/hooks/use-form';
import { authApi } from '@/lib/api/auth';
import { toFormErrors } from '@/lib/form-errors';
import { routes } from '@/lib/routes';
import { validateEmail, validateOtp } from '@/lib/validation';

const RESEND_WAIT_SECONDS = 60;

function ResendCode() {
  const { resendVerification } = useAuth();
  const [waitSeconds, setWaitSeconds] = React.useState(0);
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const waiting = waitSeconds > 0;

  React.useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setWaitSeconds((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  const resend = async () => {
    if (sending || waiting) return;
    setSending(true);
    setError(null);
    try {
      await resendVerification();
      setWaitSeconds(RESEND_WAIT_SECONDS);
    } catch (failure) {
      setError(toFormErrors(failure, []).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mt-4 flex flex-col gap-3">
      {error ? <Alert variant="error">{error}</Alert> : null}
      <Button
        type="button"
        variant="ghost"
        isLoading={sending}
        disabled={waiting || sending}
        onClick={() => void resend()}
      >
        {waiting ? strings.auth.verifyResendWait(waitSeconds) : strings.auth.verifyResend}
      </Button>
    </div>
  );
}

export function VerifyEmailForm() {
  const { user, refreshUser } = useAuth();
  const [done, setDone] = React.useState(false);
  const form = useForm({
    initialValues: { email: '', otp: '' },
    validate: ({ email, otp }) => ({
      email: user ? undefined : validateEmail(email),
      otp: validateOtp(otp),
    }),
    onSubmit: async ({ email, otp }) => {
      await authApi.verifyEmail({ email: user?.email ?? email.trim(), otp: otp.trim() });
      setDone(true);
      await refreshUser();
    },
  });

  if (done || user?.emailVerified) {
    return (
      <AuthCard title={strings.auth.verifyDoneTitle}>
        <Alert variant="success">{strings.auth.verifyDoneText}</Alert>
        <Button size="lg" className="mt-6 w-full" asChild>
          <Link href={user ? routes.home : routes.auth.login}>
            {user ? strings.auth.verifyContinue : strings.common.signIn}
          </Link>
        </Button>
      </AuthCard>
    );
  }

  if (!siteConfig.emailDeliveryEnabled) {
    return (
      <AuthCard title={strings.auth.verifyTitle}>
        <Alert variant="info" title={strings.auth.verificationDeferredTitle}>
          {strings.auth.verificationDeferredText}
        </Alert>
        <Button size="lg" variant="outline" className="mt-6 w-full" asChild>
          <Link href={routes.home}>{strings.auth.verifyBackHome}</Link>
        </Button>
      </AuthCard>
    );
  }

  const otpField = form.field('otp');

  return (
    <AuthCard
      title={strings.auth.verifyTitle}
      description={
        user ? (
          <>
            {strings.auth.verifySentTo}{' '}
            <strong className="break-all text-foreground">{user.email}</strong>.{' '}
            {strings.auth.verifyExpiry}
          </>
        ) : (
          strings.auth.verifyGuestText
        )
      }
      footer={
        user ? undefined : (
          <>
            {strings.auth.verifyNeedCode}{' '}
            <Link href={routes.auth.login} className={authLinkClass}>
              {strings.auth.verifySignInFirst}
            </Link>
          </>
        )
      }
    >
      <form method="post" noValidate onSubmit={form.handleSubmit} className="flex flex-col gap-5">
        {form.formError ? <Alert variant="error">{form.formError}</Alert> : null}
        {user ? null : (
          <FormField
            label={strings.common.email}
            type="email"
            autoComplete="email"
            disabled={form.submitting}
            {...form.field('email')}
          />
        )}
        <OtpInput
          id="verify-email-otp"
          label={strings.auth.verifyCodeLabel}
          value={otpField.value}
          onChange={(nextValue) => form.setValue('otp', nextValue)}
          error={otpField.error}
          hint={strings.auth.otpPasteHint}
          disabled={form.submitting}
        />
        <Button type="submit" size="lg" isLoading={form.submitting} disabled={form.submitting}>
          {strings.auth.verifySubmit}
        </Button>
      </form>
      {user ? <ResendCode /> : null}
    </AuthCard>
  );
}
