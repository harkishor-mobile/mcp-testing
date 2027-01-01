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
import { useForm } from '@/hooks/use-form';
import { authApi } from '@/lib/api/auth';
import { toFormErrors } from '@/lib/form-errors';
import { routes } from '@/lib/routes';
import { validateEmail, validateMatch, validateNewPassword, validateOtp } from '@/lib/validation';

type RecoveryStep = 'email' | 'otp' | 'password' | 'done';

const RESEND_WAIT_SECONDS = 60;

/**
 * Three-step Password Recovery OTP flow (ADR-18 compliant: all state stays strictly in memory).
 * 1. Request 6-digit recovery OTP (`POST /auth/forgot-password`)
 * 2. Verify 6-digit recovery OTP (`POST /auth/verify-reset-otp`) -> short-lived in-memory resetToken
 * 3. Submit new password (`POST /auth/reset-password`) -> clear memory & show success
 */
export function ForgotPasswordForm() {
  const [step, setStep] = React.useState<RecoveryStep>('email');
  const [targetEmail, setTargetEmail] = React.useState('');
  const [resetToken, setResetToken] = React.useState('');
  const [waitSeconds, setWaitSeconds] = React.useState(0);
  const [resending, setResending] = React.useState(false);
  const [resendError, setResendError] = React.useState<string | null>(null);
  const waiting = waitSeconds > 0;

  React.useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setWaitSeconds((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  const emailForm = useForm({
    initialValues: { email: '' },
    validate: ({ email }) => ({ email: validateEmail(email) }),
    onSubmit: async ({ email }) => {
      const normalized = email.trim().toLowerCase();
      await authApi.forgotPassword(normalized);
      setTargetEmail(normalized);
      setWaitSeconds(RESEND_WAIT_SECONDS);
      setResendError(null);
      setStep('otp');
    },
  });

  const otpForm = useForm({
    initialValues: { otp: '' },
    validate: ({ otp }) => ({ otp: validateOtp(otp) }),
    onSubmit: async ({ otp }) => {
      const verified = await authApi.verifyResetOtp({
        email: targetEmail,
        otp: otp.trim(),
      });
      // Kept strictly in React state (JS memory only; never URL or Web Storage).
      setResetToken(verified.resetToken);
      setStep('password');
    },
  });

  const passwordForm = useForm({
    initialValues: { newPassword: '', confirmPassword: '' },
    validate: ({ newPassword, confirmPassword }) => ({
      newPassword: validateNewPassword(newPassword),
      confirmPassword: validateMatch(confirmPassword, newPassword),
    }),
    onSubmit: async ({ newPassword }) => {
      try {
        await authApi.resetPassword({ token: resetToken, newPassword });
        setResetToken('');
        setStep('done');
      } finally {
        // Ensure a consumed/rejected token is cleared from memory on completion.
      }
    },
  });

  const handleResendOtp = async () => {
    if (resending || waiting || !targetEmail) return;
    setResending(true);
    setResendError(null);
    try {
      await authApi.forgotPassword(targetEmail);
      setWaitSeconds(RESEND_WAIT_SECONDS);
      otpForm.setValue('otp', '');
    } catch (failure) {
      setResendError(toFormErrors(failure, []).message);
    } finally {
      setResending(false);
    }
  };

  if (!siteConfig.emailDeliveryEnabled) {
    return (
      <AuthCard
        title={strings.auth.forgotTitle}
        footer={
          <Link href={routes.auth.login} className={authLinkClass}>
            {strings.auth.forgotBack}
          </Link>
        }
      >
        <Alert variant="info" title={strings.auth.forgotDeferredTitle}>
          {strings.auth.forgotDeferredText}
        </Alert>
      </AuthCard>
    );
  }

  if (step === 'done') {
    return (
      <AuthCard title={strings.auth.resetDoneTitle}>
        <Alert variant="success">{strings.auth.resetDoneText}</Alert>
        <Button size="lg" className="mt-6 w-full" asChild>
          <Link href={routes.auth.login}>{strings.common.signIn}</Link>
        </Button>
      </AuthCard>
    );
  }

  if (step === 'password') {
    return (
      <AuthCard
        title={strings.auth.forgotPasswordStepTitle}
        description={strings.auth.forgotPasswordStepText}
        footer={
          <Link href={routes.auth.login} className={authLinkClass}>
            {strings.auth.forgotBack}
          </Link>
        }
      >
        <form
          method="post"
          noValidate
          onSubmit={passwordForm.handleSubmit}
          className="flex flex-col gap-5"
        >
          {passwordForm.formError ? <Alert variant="error">{passwordForm.formError}</Alert> : null}
          <FormField
            label={strings.common.newPassword}
            type="password"
            autoComplete="new-password"
            hint={strings.common.passwordHint}
            disabled={passwordForm.submitting}
            {...passwordForm.field('newPassword')}
          />
          <FormField
            label={strings.common.confirmNewPassword}
            type="password"
            autoComplete="new-password"
            disabled={passwordForm.submitting}
            {...passwordForm.field('confirmPassword')}
          />
          <Button
            type="submit"
            size="lg"
            isLoading={passwordForm.submitting}
            disabled={passwordForm.submitting}
          >
            {strings.common.updatePassword}
          </Button>
        </form>
      </AuthCard>
    );
  }

  if (step === 'otp') {
    const otpField = otpForm.field('otp');
    return (
      <AuthCard
        title={strings.auth.forgotSentTitle}
        description={strings.auth.forgotSentText(targetEmail)}
        footer={
          <button
            type="button"
            className={authLinkClass}
            onClick={() => {
              setStep('email');
              setResetToken('');
              otpForm.setValue('otp', '');
              setResendError(null);
            }}
          >
            {strings.auth.forgotChangeEmail}
          </button>
        }
      >
        <form method="post" noValidate onSubmit={otpForm.handleSubmit} className="flex flex-col gap-5">
          {otpForm.formError ? <Alert variant="error">{otpForm.formError}</Alert> : null}
          {resendError ? <Alert variant="error">{resendError}</Alert> : null}
          <OtpInput
            id="forgot-password-otp"
            label={strings.auth.forgotOtpLabel}
            value={otpField.value}
            onChange={(nextValue) => otpForm.setValue('otp', nextValue)}
            error={otpField.error}
            hint={strings.auth.forgotOtpHint}
            disabled={otpForm.submitting}
          />
          <Button type="submit" size="lg" isLoading={otpForm.submitting} disabled={otpForm.submitting}>
            {strings.auth.forgotVerifySubmit}
          </Button>
        </form>
        <div className="mt-4 flex flex-col gap-2">
          <Button
            type="button"
            variant="ghost"
            isLoading={resending}
            disabled={waiting || resending || otpForm.submitting}
            onClick={() => void handleResendOtp()}
          >
            {waiting ? strings.auth.forgotResendWait(waitSeconds) : strings.auth.forgotResend}
          </Button>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title={strings.auth.forgotTitle}
      description={strings.auth.forgotText}
      footer={
        <Link href={routes.auth.login} className={authLinkClass}>
          {strings.auth.forgotBack}
        </Link>
      }
    >
      <form method="post" noValidate onSubmit={emailForm.handleSubmit} className="flex flex-col gap-5">
        {emailForm.formError ? <Alert variant="error">{emailForm.formError}</Alert> : null}
        <FormField
          label={strings.common.email}
          type="email"
          autoComplete="email"
          disabled={emailForm.submitting}
          {...emailForm.field('email')}
        />
        <Button type="submit" size="lg" isLoading={emailForm.submitting} disabled={emailForm.submitting}>
          {strings.auth.forgotSubmit}
        </Button>
      </form>
    </AuthCard>
  );
}
