'use client';

import Link from 'next/link';
import * as React from 'react';
import { AuthCard, authLinkClass } from '@/components/auth/auth-card';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { strings } from '@/config/strings';
import { routes } from '@/lib/routes';

/**
 * Legacy `/reset-password` route retained safely without expecting tokens in emailed URLs.
 * Password recovery uses the 3-step 6-digit OTP flow on `/forgot-password`.
 */
export function ResetPasswordForm() {
  return (
    <AuthCard
      title={strings.auth.resetTitle}
      footer={
        <Link href={routes.auth.login} className={authLinkClass}>
          {strings.auth.forgotBack}
        </Link>
      }
    >
      <Alert variant="info" title={strings.auth.resetInvalidTitle}>
        {strings.auth.resetInvalidText}
      </Alert>
      <Button size="lg" className="mt-6 w-full" asChild>
        <Link href={routes.auth.forgotPassword}>{strings.auth.resetNewLink}</Link>
      </Button>
    </AuthCard>
  );
}
