'use client';

import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getMessaging,
  getToken,
  isSupported,
  onMessage,
  type MessagePayload,
  type Messaging,
} from 'firebase/messaging';
import { getFirebaseWebConfig } from '@/lib/firebase-config';

const FIREBASE_CLIENT_APP_NAME = 'nearkart-web';
const SERVICE_WORKER_PATH = '/firebase-messaging-sw.js';
/** The first subscription in a new browser profile can take half a minute. */
const TOKEN_TIMEOUT_MS = 60_000;

export type BrowserPermissionState = NotificationPermission | 'unsupported';

export interface ForegroundNotificationPayload {
  title: string;
  body: string;
  url: string;
  eventType?: string;
}

// Held strictly in JS memory (never written to localStorage, sessionStorage, or cookies).
let activeWebToken: string | null = null;
let lastRegisteredForUserId: string | null = null;
let inFlightSync: Promise<string | null> | null = null;

export function sanitizeRelativeNotificationUrl(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') {
    return '/';
  }
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return '/';
  }
  return trimmed;
}

export function getBrowserNotificationPermission(): BrowserPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function getActiveWebFcmToken(): string | null {
  return activeWebToken;
}

export function clearActiveWebFcmToken(): void {
  activeWebToken = null;
  lastRegisteredForUserId = null;
}

export function getDeviceDisplayName(): string {
  if (typeof navigator === 'undefined') {
    return 'Web Browser';
  }
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua)
      ? 'Chrome'
      : /Safari\//.test(ua)
        ? 'Safari'
        : /Firefox\//.test(ua)
          ? 'Firefox'
          : 'Browser';
  const os = /Mac OS X/.test(ua)
    ? 'macOS'
    : /Windows/.test(ua)
      ? 'Windows'
      : /Android/.test(ua)
        ? 'Android'
        : /iPhone|iPad/.test(ua)
          ? 'iOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : 'Web';
  return `${browser} on ${os}`.slice(0, 120);
}

async function getMessagingInstance(): Promise<{
  messaging: Messaging;
  vapidKey: string;
} | null> {
  if (typeof window === 'undefined') {
    return null;
  }
  const config = getFirebaseWebConfig();
  if (!config) {
    return null;
  }
  const supported = await isSupported().catch(() => false);
  if (!supported || !('serviceWorker' in navigator) || !('Notification' in window)) {
    return null;
  }

  let app: FirebaseApp;
  const existing = getApps().find((item) => item.name === FIREBASE_CLIENT_APP_NAME);
  if (existing) {
    app = existing;
  } else {
    app = initializeApp(
      {
        apiKey: config.apiKey,
        authDomain: config.authDomain,
        projectId: config.projectId,
        storageBucket: config.storageBucket,
        messagingSenderId: config.messagingSenderId,
        appId: config.appId,
      },
      FIREBASE_CLIENT_APP_NAME,
    );
    // Keep default app lookup available for tooling without throwing duplicate-app errors.
    void getApp;
  }

  return {
    messaging: getMessaging(app),
    vapidKey: config.vapidKey,
  };
}

/**
 * Retrieves an FCM web registration token.
 * - Never prompts the browser permission dialog unless `requestPermission` is explicitly `true`.
 * - Returns null gracefully for unsupported browsers, denied permission, or missing config.
 */
export async function obtainWebFcmToken(options: {
  requestPermission: boolean;
}): Promise<string | null> {
  const permission = getBrowserNotificationPermission();
  if (permission === 'unsupported') {
    return null;
  }
  let resolvedPermission: NotificationPermission = permission;
  if (resolvedPermission === 'default') {
    if (!options.requestPermission) {
      return null;
    }
    try {
      resolvedPermission = await Notification.requestPermission();
    } catch {
      return null;
    }
  }
  if (resolvedPermission !== 'granted') {
    return null;
  }

  const instance = await getMessagingInstance();
  if (!instance) {
    return null;
  }

  try {
    await navigator.serviceWorker.register(SERVICE_WORKER_PATH, { scope: '/' });
    // On a first visit the worker is still installing, and the browser refuses to subscribe until
    // it is active.
    const tokenPromise = navigator.serviceWorker.ready.then((registration) =>
      getToken(instance.messaging, {
        vapidKey: instance.vapidKey,
        serviceWorkerRegistration: registration,
      }),
    );
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<string | null>((resolve) => {
      timeoutId = setTimeout(() => resolve(null), TOKEN_TIMEOUT_MS);
    });
    const token = await Promise.race([tokenPromise, timeoutPromise]).finally(() => {
      clearTimeout(timeoutId);
    });
    if (!token) {
      return null;
    }
    activeWebToken = token;
    return token;
  } catch (error) {
    console.warn('[push] No notification token:', error instanceof Error ? error.message : 'unknown');
    return null;
  }
}

/**
 * Deduplicates concurrent FCM token registration calls for the same authenticated user.
 */
export async function syncWebFcmTokenForUser(params: {
  userId: string;
  requestPermission: boolean;
  registerFn: (token: string, deviceName: string) => Promise<void>;
  force?: boolean;
}): Promise<string | null> {
  if (inFlightSync) {
    return inFlightSync;
  }

  inFlightSync = (async () => {
    const token = await obtainWebFcmToken({ requestPermission: params.requestPermission });
    if (!token) {
      return null;
    }
    if (
      !params.force &&
      lastRegisteredForUserId === params.userId &&
      activeWebToken === token
    ) {
      return token;
    }
    try {
      await params.registerFn(token, getDeviceDisplayName());
      lastRegisteredForUserId = params.userId;
      return token;
    } catch {
      return null;
    }
  })().finally(() => {
    inFlightSync = null;
  });

  return inFlightSync;
}

export async function subscribeForegroundPush(
  handler: (payload: ForegroundNotificationPayload) => void,
): Promise<() => void> {
  const instance = await getMessagingInstance();
  if (!instance) {
    return () => {};
  }

  return onMessage(instance.messaging, (raw: MessagePayload) => {
    const title = raw.notification?.title ?? 'NearKart';
    const body = raw.notification?.body ?? '';
    const url = sanitizeRelativeNotificationUrl(raw.data?.url);
    handler({
      title,
      body,
      url,
      eventType: raw.data?.eventType,
    });
  });
}
