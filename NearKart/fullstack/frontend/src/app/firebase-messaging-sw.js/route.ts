import { NextResponse } from 'next/server';
import { getFirebaseWebConfig } from '@/lib/firebase-config';

export const dynamic = 'force-dynamic';

const FIREBASE_COMPAT_VERSION = '13.5.1';

/**
 * Dynamically serves /firebase-messaging-sw.js using public NEXT_PUBLIC_FIREBASE_* config
 * from runtime environment variables (zero hardcoded keys committed to repository).
 */
export function GET(): NextResponse {
  const config = getFirebaseWebConfig();
  if (!config) {
    return new NextResponse(
      `// Firebase Web Push not configured.\nself.addEventListener('install', () => self.skipWaiting());\n`,
      {
        status: 200,
        headers: {
          'Content-Type': 'application/javascript; charset=utf-8',
          'Service-Worker-Allowed': '/',
          'Cache-Control': 'no-store',
        },
      },
    );
  }

  const publicConfigJson = JSON.stringify({
    apiKey: config.apiKey,
    authDomain: config.authDomain,
    projectId: config.projectId,
    storageBucket: config.storageBucket,
    messagingSenderId: config.messagingSenderId,
    appId: config.appId,
  });

  const script = `
importScripts('https://www.gstatic.com/firebasejs/${FIREBASE_COMPAT_VERSION}/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/${FIREBASE_COMPAT_VERSION}/firebase-messaging-compat.js');

firebase.initializeApp(${publicConfigJson});
const messaging = firebase.messaging();

function sanitizePath(raw) {
  if (typeof raw !== 'string') return '/';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\\\')) {
    return '/';
  }
  return trimmed;
}

messaging.onBackgroundMessage((payload) => {
  const title = (payload && payload.notification && payload.notification.title) || 'NearKart';
  const body = (payload && payload.notification && payload.notification.body) || '';
  const targetUrl = sanitizePath(payload && payload.data && payload.data.url);

  self.registration.showNotification(title, {
    body,
    data: { url: targetUrl },
  });
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetPath = sanitizePath(event.notification && event.notification.data && event.notification.data.url);
  const targetUrl = new URL(targetPath, self.location.origin).toString();

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          client.navigate(targetUrl).catch(() => {});
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
`.trimStart();

  return new NextResponse(script, {
    status: 200,
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Service-Worker-Allowed': '/',
      'Cache-Control': 'no-store',
    },
  });
}
