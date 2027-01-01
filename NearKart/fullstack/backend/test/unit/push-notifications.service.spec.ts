import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { DevicePlatform, NotificationStatus } from '@prisma/client';
import type { ValidatedEnv } from '../../src/config/env.validation';
import type { FirebaseAdminService } from '../../src/modules/notifications/firebase-admin.service';
import {
  PushNotificationsService,
  sanitizeRelativePushPath,
} from '../../src/modules/notifications/push-notifications.service';
import type { PrismaService } from '../../src/prisma/prisma.service';

interface MockToken {
  id: string;
  userId: string;
  token: string;
  platform: DevicePlatform;
  deviceName: string | null;
  userAgent: string | null;
  isActive: boolean;
  lastSeenAt: Date;
  lastUsedAt: Date | null;
  deactivatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

function makeHarness(opts: { fcmEnabled?: boolean; pushEnabled?: boolean } = {}) {
  const tokens: MockToken[] = [];
  const logs: Array<{
    eventType: string;
    recipient: string;
    sourceEventId: string;
    status: NotificationStatus;
  }> = [];

  const prisma = {
    user: {
      findUnique: jest.fn().mockResolvedValue({
        isActive: true,
        pushNotificationsEnabled: opts.pushEnabled ?? true,
      }),
      update: jest.fn().mockImplementation(async ({ data }: { data: { pushNotificationsEnabled: boolean } }) => ({
        pushNotificationsEnabled: data.pushNotificationsEnabled,
      })),
    },
    deviceToken: {
      upsert: jest.fn().mockImplementation(async ({ where, create, update }: {
        where: { token: string };
        create: Omit<MockToken, 'id' | 'lastUsedAt' | 'createdAt' | 'updatedAt'>;
        update: Partial<MockToken>;
      }) => {
        const existing = tokens.find((t) => t.token === where.token);
        if (existing) {
          Object.assign(existing, update, { updatedAt: new Date() });
          return existing;
        }
        const now = new Date();
        const created: MockToken = {
          id: `tok-${tokens.length + 1}`,
          ...create,
          lastUsedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        tokens.push(created);
        return created;
      }),
      updateMany: jest.fn().mockImplementation(async ({ where, data }: {
        where: { token?: string; id?: string | { in: string[] }; userId?: string; isActive?: boolean };
        data: Partial<MockToken>;
      }) => {
        let count = 0;
        for (const t of tokens) {
          if (where.token && t.token !== where.token) continue;
          if (where.userId && t.userId !== where.userId) continue;
          if (where.isActive !== undefined && t.isActive !== where.isActive) continue;
          if (typeof where.id === 'string' && t.id !== where.id) continue;
          if (where.id && typeof where.id === 'object' && !where.id.in.includes(t.id)) continue;
          Object.assign(t, data);
          count += 1;
        }
        return { count };
      }),
      findMany: jest.fn().mockImplementation(async ({ where }: { where: { userId: string; isActive: boolean } }) =>
        tokens.filter((t) => t.userId === where.userId && t.isActive === where.isActive),
      ),
    },
    notificationLog: {
      findUnique: jest.fn().mockImplementation(async ({ where }: {
        where: { eventType_recipient_sourceEventId: { eventType: string; recipient: string; sourceEventId: string } };
      }) => {
        const k = where.eventType_recipient_sourceEventId;
        return logs.find(
          (l) => l.eventType === k.eventType && l.recipient === k.recipient && l.sourceEventId === k.sourceEventId,
        ) ?? null;
      }),
      upsert: jest.fn().mockImplementation(async ({ where, create, update }: {
        where: { eventType_recipient_sourceEventId: { eventType: string; recipient: string; sourceEventId: string } };
        create: { eventType: string; recipient: string; sourceEventId: string; status: NotificationStatus };
        update: { status: NotificationStatus };
      }) => {
        const k = where.eventType_recipient_sourceEventId;
        const existing = logs.find(
          (l) => l.eventType === k.eventType && l.recipient === k.recipient && l.sourceEventId === k.sourceEventId,
        );
        if (existing) {
          existing.status = update.status;
          return existing;
        }
        logs.push({ ...create });
        return create;
      }),
    },
  };

  const firebaseAdmin = {
    isEnabled: jest.fn().mockReturnValue(opts.fcmEnabled ?? true),
    sendEachForMulticast: jest.fn(),
  };

  const config = {
    get: jest.fn((k: string) => (k === 'FRONTEND_URL' ? 'https://nearkart.example' : undefined)),
  } as unknown as ConfigService<ValidatedEnv, true>;

  const service = new PushNotificationsService(
    prisma as unknown as PrismaService,
    firebaseAdmin as unknown as FirebaseAdminService,
    config,
  );

  return { service, prisma, firebaseAdmin, tokens, logs };
}

describe('PushNotificationsService (NK-17)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('sanitizes push click paths to strictly safe same-origin relative URLs', () => {
    expect(sanitizeRelativePushPath('/dashboard/bookings/123')).toBe('/dashboard/bookings/123');
    expect(sanitizeRelativePushPath('/owner/bookings')).toBe('/owner/bookings');
    expect(sanitizeRelativePushPath('//evil.example/phish')).toBe('/');
    expect(sanitizeRelativePushPath('https://evil.example')).toBe('/');
    expect(sanitizeRelativePushPath('/\\evil')).toBe('/');
    expect(sanitizeRelativePushPath(undefined)).toBe('/');
  });

  it('supports multiple devices, deduplicates identical token upserts, and omits full token in responses', async () => {
    const logSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const { service, tokens } = makeHarness();
    const rawWeb = 'fcm-web-token-abcdefghijklmnopqrstuvwxyz-1234';
    const rawIos = 'fcm-ios-token-abcdefghijklmnopqrstuvwxyz-9876';

    const first = await service.registerDeviceToken('user-1', {
      token: rawWeb,
      platform: DevicePlatform.WEB,
      deviceName: 'Chrome on macOS',
    });
    const dup = await service.registerDeviceToken('user-1', {
      token: rawWeb,
      platform: DevicePlatform.WEB,
      deviceName: 'Chrome Updated',
    });
    const ios = await service.registerDeviceToken('user-1', {
      token: rawIos,
      platform: DevicePlatform.IOS,
      deviceName: 'iPhone',
    });

    expect(tokens).toHaveLength(2);
    expect(first.tokenSuffix).toBe('1234');
    expect(dup.deviceName).toBe('Chrome Updated');
    expect(ios.platform).toBe(DevicePlatform.IOS);
    expect('token' in first).toBe(false);
    expect(JSON.stringify(logSpy.mock.calls)).not.toContain(rawWeb);
  });

  it('prevents cross-user token removal', async () => {
    const { service, tokens } = makeHarness();
    const ownerToken = 'owner-secret-fcm-token-1234567890-abcd';
    const saved = await service.registerDeviceToken('owner-1', {
      token: ownerToken,
      platform: DevicePlatform.WEB,
    });

    const byToken = await service.removeDeviceToken('attacker-1', ownerToken);
    const byId = await service.removeDeviceTokenById('attacker-1', saved.id);
    expect(byToken).toEqual({ removed: false });
    expect(byId).toEqual({ removed: false });
    expect(tokens[0].isActive).toBe(true);

    const legit = await service.removeDeviceToken('owner-1', ownerToken);
    expect(legit).toEqual({ removed: true });
    expect(tokens[0].isActive).toBe(false);
  });

  it('sends multicast push, cleans invalid tokens, deduplicates repeat events, and respects opt-out', async () => {
    const { service, firebaseAdmin, tokens } = makeHarness();
    await service.registerDeviceToken('cust-1', {
      token: 'valid-token-abcdefghijklmnopqrstuvwxyz-1111',
      platform: DevicePlatform.WEB,
    });
    await service.registerDeviceToken('cust-1', {
      token: 'stale-token-abcdefghijklmnopqrstuvwxyz-2222',
      platform: DevicePlatform.ANDROID,
    });

    firebaseAdmin.sendEachForMulticast.mockResolvedValueOnce({
      successCount: 1,
      failureCount: 1,
      responses: [
        { success: true, messageId: 'projects/nk/messages/1' },
        {
          success: false,
          error: { code: 'messaging/registration-token-not-registered' },
        },
      ],
    });

    const res1 = await service.sendPushToUser({
      userId: 'cust-1',
      bookingId: 'bkg-1',
      eventType: 'PUSH_BOOKING_CONFIRMED_CUSTOMER',
      sourceEventId: 'payment:pay-1:succeeded',
      title: 'Booking Confirmed',
      body: 'Confirmed!',
      path: '/dashboard/bookings/bkg-1',
    });
    expect(res1).toEqual({
      outcome: 'sent',
      successCount: 1,
      failureCount: 1,
      cleanedTokenCount: 1,
    });
    expect(tokens[0].lastUsedAt).toBeInstanceOf(Date);
    expect(tokens[1].isActive).toBe(false);

    // Duplicate event is skipped cleanly
    const resDup = await service.sendPushToUser({
      userId: 'cust-1',
      bookingId: 'bkg-1',
      eventType: 'PUSH_BOOKING_CONFIRMED_CUSTOMER',
      sourceEventId: 'payment:pay-1:succeeded',
      title: 'Booking Confirmed',
      body: 'Confirmed!',
      path: '/dashboard/bookings/bkg-1',
    });
    expect(resDup.outcome).toBe('skipped_duplicate');
    expect(firebaseAdmin.sendEachForMulticast).toHaveBeenCalledTimes(1);

    // Opted-out user receives zero pushes
    const optedOut = makeHarness({ pushEnabled: false });
    await optedOut.service.registerDeviceToken('cust-2', {
      token: 'opted-out-token-abcdefghijklmnopqrstuv-3333',
      platform: DevicePlatform.WEB,
    });
    const resOpt = await optedOut.service.sendPushToUser({
      userId: 'cust-2',
      eventType: 'PUSH_BOOKING_CONFIRMED_CUSTOMER',
      sourceEventId: 'payment:pay-2:succeeded',
      title: 'Booking Confirmed',
      body: 'Confirmed!',
      path: '/dashboard/bookings/bkg-2',
    });
    expect(resOpt.outcome).toBe('opted_out');
    expect(optedOut.firebaseAdmin.sendEachForMulticast).not.toHaveBeenCalled();
  });
});
