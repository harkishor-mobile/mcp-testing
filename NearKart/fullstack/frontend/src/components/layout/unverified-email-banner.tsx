'use client';

import { MailWarning, X } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/auth-context';
import { ApiClientError } from '@/lib/api-client';

/**
 * Non-blocking unverified-email reminder banner (ADR-05).
 * Dismissible per session; offers one-click OTP resend.
 */
export function UnverifiedEmailBanner() {
  const { user, isAuthenticated, resendVerification } = useAuth();
  const [dismissed, setDismissed] = React.useState(false);
  const [sending, setSending] = React.useState(false);

  if (!isAuthenticated || !user || user.emailVerified || dismissed) {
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
          : 'Could not resend verification code right now.';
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
            Please verify your email address (<strong>{user.email}</strong>) to protect your
            account.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            isLoading={sending}
            onClick={() => {
              void handleResend();
            }}
          >
            Resend code
          </Button>
          <button
            type="button"
            aria-label="Dismiss email verification reminder"
            onClick={() => setDismissed(true)}
            className="rounded-md p-1 text-secondary transition-colors hover:bg-warning/15 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
