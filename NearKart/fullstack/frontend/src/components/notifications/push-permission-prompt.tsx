'use client';

import { useQueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { strings } from '@/config/strings';
import { useAuth } from '@/contexts/auth-context';
import { getBrowserNotificationPermission } from '@/lib/firebase-messaging';
import { markPushAsked, registerBrowserForPush, shouldAskForPush } from '@/lib/push-registration';

/**
 * Asks once after the first login or registration whether to turn on notifications. The browser's
 * own prompt opens only after "Allow", because a refusal there can only be undone in its settings.
 */
export function PushPermissionPrompt() {
  const { user, isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const [answeredFor, setAnsweredFor] = React.useState<string | null>(null);

  if (!isAuthenticated || !user) {
    return null;
  }

  const handleAllow = async () => {
    const toastId = toast.loading(strings.push.enabling);
    const token = await registerBrowserForPush(user.id, true);
    const permission = getBrowserNotificationPermission();
    if (token) {
      toast.success(strings.push.enabledToast, { id: toastId });
      await queryClient.invalidateQueries({ queryKey: ['push-notifications', 'status'] });
    } else if (permission === 'denied') {
      toast.error(strings.push.deniedToast, { id: toastId });
    } else if (permission === 'granted') {
      toast.error(strings.push.saveFailedToast, { id: toastId });
    } else {
      // The browser's prompt was closed without an answer.
      toast.dismiss(toastId);
    }
  };

  return (
    <ConfirmDialog
      open={answeredFor !== user.id && shouldAskForPush(user.id)}
      onOpenChange={(open) => {
        if (!open) {
          markPushAsked(user.id);
          setAnsweredFor(user.id);
        }
      }}
      title={strings.push.promptTitle}
      description={strings.push.promptText}
      confirmLabel={strings.push.promptAllow}
      cancelLabel={strings.push.promptLater}
      onConfirm={handleAllow}
    />
  );
}
