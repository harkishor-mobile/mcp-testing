'use client';

import { MailWarning, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { siteConfig } from '@/config/site';
import { strings } from '@/config/strings';
import { useAuth } from '@/contexts/auth-context';
import { ApiClientError } from '@/lib/api-client';
import { routes } from '@/lib/routes';

/**
 * Non-blocking unverified-email reminder banner (ADR-05).
 * Dismissible per session; offers one-click OTP resend.
 */
export function UnverifiedEmailBanner() {
  const { user, isAuthenticated, resendVerification } = useAuth();
  const pathname = usePathname();
  const [dismissed, setDismissed] = React.useState(false);
  const [sending, setSending] = React.useState(false);

  if (!isAuthenticated || !user || user.emailVerified || dismissed || pathname === routes.auth.verifyEmail) {
    return null;
  }

  const handleResend = async () => {
    setSending(true);
    try {
      await resendVerification();
    } catch (error) {
      const msg =
        error instanceof ApiClientError
          ? error.message
          : strings.emailBanner.resendFailed;
      toast.error(msg);
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      role="status"
      className="border-b border-warning/30 bg-warning-soft text-foreground"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-sm sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5">
          <MailWarning className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <span>
            {siteConfig.emailDeliveryEnabled ? (
              <>
                {strings.emailBanner.beforeEmail}
                <strong>{user.email}</strong>
                {strings.emailBanner.afterEmail}
              </>
            ) : (
              <>
                {strings.emailBanner.deferredBeforeEmail}
                <strong>{user.email}</strong>
                {strings.emailBanner.deferredAfterEmail}
              </>
            )}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {siteConfig.emailDeliveryEnabled ? (
            <>
              <Button size="sm" asChild>
                <Link href={routes.auth.verifyEmail}>{strings.emailBanner.enterCode}</Link>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                isLoading={sending}
                onClick={() => {
                  void handleResend();
                }}
              >
                {strings.emailBanner.resend}
              </Button>
            </>
          ) : null}
          <button
            type="button"
            aria-label={strings.emailBanner.dismiss}
            onClick={() => setDismissed(true)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-secondary pointer-coarse:h-11 pointer-coarse:w-11 transition-colors hover:bg-warning/15 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
