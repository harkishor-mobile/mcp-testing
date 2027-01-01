import { notificationsApi } from '@/lib/api/notifications';
import { isFirebaseWebConfigured } from '@/lib/firebase-config';
import { getBrowserNotificationPermission, syncWebFcmTokenForUser } from '@/lib/firebase-messaging';

const ASKED_KEY_PREFIX = 'nearkart-push-asked:';

/** Gets this browser's FCM token and saves it to the signed-in user's devices. */
export function registerBrowserForPush(
  userId: string,
  requestPermission: boolean,
): Promise<string | null> {
  return syncWebFcmTokenForUser({
    userId,
    requestPermission,
    registerFn: async (token, deviceName) => {
      await notificationsApi.registerDeviceToken({ token, platform: 'WEB', deviceName });
    },
  });
}

/** True until this user has answered once in this browser, and only while the browser can still ask. */
export function shouldAskForPush(userId: string): boolean {
  if (!isFirebaseWebConfigured() || getBrowserNotificationPermission() !== 'default') {
    return false;
  }
  try {
    return window.localStorage.getItem(ASKED_KEY_PREFIX + userId) === null;
  } catch {
    // Without storage the answer cannot be remembered, and asking on every page would be worse.
    return false;
  }
}

export function markPushAsked(userId: string): void {
  try {
    window.localStorage.setItem(ASKED_KEY_PREFIX + userId, '1');
  } catch {
    // Storage is blocked; the prompt still stays closed until the next page load.
  }
}
