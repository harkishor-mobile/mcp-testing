'use client';

import { useRouter } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { strings } from '@/config/strings';
import { useAuth } from '@/contexts/auth-context';
import { notificationsApi } from '@/lib/api/notifications';
import {
  subscribeForegroundPush,
  syncWebFcmTokenForUser,
} from '@/lib/firebase-messaging';

/**
 * Listens for foreground FCM messages and refreshes tokens when the user returns to the tab.
 * Mounted once inside AppProviders; displays nothing and skips registration when logged out.
 */
export function PushNotificationManager() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();

  React.useEffect(() => {
    if (!isAuthenticated || !user) {
      return;
    }

    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    void subscribeForegroundPush((payload) => {
      if (cancelled) return;
      toast(payload.title, {
        description: payload.body,
        action: {
          label: strings.push.viewAction,
          onClick: () => {
            router.push(payload.url);
          },
        },
      });
    }).then((unsub) => {
      if (cancelled) {
        unsub();
      } else {
        unsubscribe = unsub;
      }
    });

    const syncIfGranted = () => {
      if (document.visibilityState === 'visible') {
        void syncWebFcmTokenForUser({
          userId: user.id,
          requestPermission: false,
          registerFn: async (token, deviceName) => {
            await notificationsApi.registerDeviceToken({
              token,
              platform: 'WEB',
              deviceName,
            });
          },
        });
      }
    };

    document.addEventListener('visibilitychange', syncIfGranted);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', syncIfGranted);
      unsubscribe?.();
    };
  }, [isAuthenticated, user, router]);

  return null;
}
