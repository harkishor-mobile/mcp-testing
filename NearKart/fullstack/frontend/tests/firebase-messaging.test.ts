import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  getBrowserNotificationPermission,
  getDeviceDisplayName,
  obtainWebFcmToken,
  sanitizeRelativeNotificationUrl,
} from '@/lib/firebase-messaging';

describe('firebase-messaging helpers (NK-17)', () => {
  it('allows only safe same-origin relative click navigation paths', () => {
    assert.equal(sanitizeRelativeNotificationUrl('/dashboard/bookings/123'), '/dashboard/bookings/123');
    assert.equal(sanitizeRelativeNotificationUrl('/owner/bookings'), '/owner/bookings');
    assert.equal(sanitizeRelativeNotificationUrl('//evil.example/x'), '/');
    assert.equal(sanitizeRelativeNotificationUrl('https://evil.example/x'), '/');
    assert.equal(sanitizeRelativeNotificationUrl('/\\evil'), '/');
    assert.equal(sanitizeRelativeNotificationUrl(undefined), '/');
  });

  it('gracefully reports unsupported outside browser environment without throwing', async () => {
    assert.equal(getBrowserNotificationPermission(), 'unsupported');
    const token = await obtainWebFcmToken({ requestPermission: false });
    assert.equal(token, null);
    assert.equal(typeof getDeviceDisplayName(), 'string');
    assert.ok(getDeviceDisplayName().length > 0);
  });
});
