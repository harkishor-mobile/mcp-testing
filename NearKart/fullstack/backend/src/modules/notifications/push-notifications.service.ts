import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DevicePlatform,
  NotificationChannel,
  NotificationStatus,
} from '@prisma/client';
import type { ValidatedEnv } from '../../config/env.validation';
import { PrismaService } from '../../prisma/prisma.service';
import { FirebaseAdminService } from './firebase-admin.service';
import type {
  DeviceTokenSummaryDto,
  PushNotificationStatusDto,
  RegisterDeviceTokenDto,
} from './push-notifications.dto';

export interface PushSendResult {
  outcome:
    | 'sent'
    | 'skipped_duplicate'
    | 'disabled'
    | 'opted_out'
    | 'no_devices'
    | 'failed';
  successCount: number;
  failureCount: number;
  cleanedTokenCount: number;
}

export interface SendPushParams {
  userId: string;
  bookingId?: string;
  eventType: string;
  sourceEventId: string;
  title: string;
  body: string;
  /** Strictly same-origin relative path (e.g. "/dashboard/bookings/<id>"). */
  path: string;
  data?: Record<string, string>;
}

const INVALID_TOKEN_ERROR_CODES = new Set<string>([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/invalid-argument',
]);

/**
 * Ensures push click navigation paths are strictly safe relative paths starting with "/".
 */
export function sanitizeRelativePushPath(raw: string | undefined): string {
  if (!raw || typeof raw !== 'string') {
    return '/';
  }
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return '/';
  }
  return trimmed;
}

function toSummary(row: {
  id: string;
  token: string;
  platform: DevicePlatform;
  deviceName: string | null;
  isActive: boolean;
  lastSeenAt: Date;
  lastUsedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): DeviceTokenSummaryDto {
  return {
    id: row.id,
    platform: row.platform,
    deviceName: row.deviceName,
    isActive: row.isActive,
    tokenSuffix: row.token.slice(-4),
    lastSeenAt: row.lastSeenAt,
    lastUsedAt: row.lastUsedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * FCM push notification & device-token management service (NK-17).
 * - Multi-device support across WEB, ANDROID, and IOS (future React Native compatible).
 * - Never trusts userId from request bodies; caller always supplies JWT-derived userId.
 * - Deduplicates via NotificationLog (channel = PUSH, unique (eventType, userId, sourceEventId)).
 * - Automatically deactivates unregistered/invalid tokens returned by FCM.
 * - Never logs full FCM tokens, credentials, or sensitive customer/payment details.
 */
@Injectable()
export class PushNotificationsService {
  private readonly logger = new Logger(PushNotificationsService.name);
  private readonly frontendUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly firebaseAdmin: FirebaseAdminService,
    private readonly configService: ConfigService<ValidatedEnv, true>,
  ) {
    this.frontendUrl = this.configService.get('FRONTEND_URL', { infer: true });
  }

  async registerDeviceToken(
    userId: string,
    dto: RegisterDeviceTokenDto,
    userAgent?: string,
  ): Promise<DeviceTokenSummaryDto> {
    const now = new Date();
    const cleanAgent =
      typeof userAgent === 'string' && userAgent.trim().length > 0
        ? userAgent.trim().slice(0, 512)
        : null;
    const cleanDeviceName =
      typeof dto.deviceName === 'string' && dto.deviceName.trim().length > 0
        ? dto.deviceName.trim().slice(0, 120)
        : null;

    // Possession of the live FCM registration token proves device ownership on shared browsers.
    const saved = await this.prisma.deviceToken.upsert({
      where: { token: dto.token },
      create: {
        userId,
        token: dto.token,
        platform: dto.platform,
        deviceName: cleanDeviceName,
        userAgent: cleanAgent,
        isActive: true,
        lastSeenAt: now,
        deactivatedAt: null,
      },
      update: {
        userId,
        platform: dto.platform,
        deviceName: cleanDeviceName,
        userAgent: cleanAgent,
        isActive: true,
        lastSeenAt: now,
        deactivatedAt: null,
      },
      select: {
        id: true,
        token: true,
        platform: true,
        deviceName: true,
        isActive: true,
        lastSeenAt: true,
        lastUsedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    this.logger.log(
      JSON.stringify({
        event: 'fcm_token_registered',
        tokenId: saved.id,
        platform: saved.platform,
      }),
    );

    return toSummary(saved);
  }

  async removeDeviceToken(userId: string, token: string): Promise<{ removed: boolean }> {
    const now = new Date();
    // Scoped strictly to authenticated userId so users can never deactivate another user's token.
    const result = await this.prisma.deviceToken.updateMany({
      where: {
        token,
        userId,
        isActive: true,
      },
      data: {
        isActive: false,
        deactivatedAt: now,
      },
    });

    return { removed: result.count > 0 };
  }

  async removeDeviceTokenById(userId: string, id: string): Promise<{ removed: boolean }> {
    const now = new Date();
    const result = await this.prisma.deviceToken.updateMany({
      where: {
        id,
        userId,
        isActive: true,
      },
      data: {
        isActive: false,
        deactivatedAt: now,
      },
    });

    return { removed: result.count > 0 };
  }

  async getNotificationStatus(userId: string): Promise<PushNotificationStatusDto> {
    const [user, devices] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { pushNotificationsEnabled: true },
      }),
      this.prisma.deviceToken.findMany({
        where: { userId, isActive: true },
        orderBy: { lastSeenAt: 'desc' },
        select: {
          id: true,
          token: true,
          platform: true,
          deviceName: true,
          isActive: true,
          lastSeenAt: true,
          lastUsedAt: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
    ]);

    return {
      pushNotificationsEnabled: user?.pushNotificationsEnabled ?? false,
      fcmConfigured: this.firebaseAdmin.isEnabled(),
      activeDeviceCount: devices.length,
      devices: devices.map(toSummary),
    };
  }

  async updatePushPreference(
    userId: string,
    pushNotificationsEnabled: boolean,
  ): Promise<{ pushNotificationsEnabled: boolean }> {
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { pushNotificationsEnabled },
      select: { pushNotificationsEnabled: true },
    });
    return updated;
  }

  async sendPushToUser(params: SendPushParams): Promise<PushSendResult> {
    if (!this.firebaseAdmin.isEnabled()) {
      return { outcome: 'disabled', successCount: 0, failureCount: 0, cleanedTokenCount: 0 };
    }

    const recipientKey = params.userId;

    // Duplicate prevention via NotificationLog unique (eventType, recipient, sourceEventId).
    try {
      const existing = await this.prisma.notificationLog.findUnique({
        where: {
          eventType_recipient_sourceEventId: {
            eventType: params.eventType,
            recipient: recipientKey,
            sourceEventId: params.sourceEventId,
          },
        },
        select: { status: true },
      });
      if (existing?.status === NotificationStatus.SENT) {
        return {
          outcome: 'skipped_duplicate',
          successCount: 0,
          failureCount: 0,
          cleanedTokenCount: 0,
        };
      }
    } catch {
      this.logger.warn(
        JSON.stringify({
          event: 'fcm_dedupe_lookup_failed',
          eventType: params.eventType,
          sourceEventId: params.sourceEventId,
        }),
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: params.userId },
      select: { isActive: true, pushNotificationsEnabled: true },
    });
    if (!user || !user.isActive || !user.pushNotificationsEnabled) {
      return { outcome: 'opted_out', successCount: 0, failureCount: 0, cleanedTokenCount: 0 };
    }

    const tokens = await this.prisma.deviceToken.findMany({
      where: { userId: params.userId, isActive: true },
      select: { id: true, token: true },
    });
    if (tokens.length === 0) {
      return { outcome: 'no_devices', successCount: 0, failureCount: 0, cleanedTokenCount: 0 };
    }

    const safePath = sanitizeRelativePushPath(params.path);
    const dataPayload: Record<string, string> = {
      eventType: params.eventType,
      url: safePath,
      ...(params.bookingId ? { bookingId: params.bookingId } : {}),
      ...(params.data ?? {}),
    };

    const base = this.frontendUrl.replace(/\/+$/, '');
    const absoluteLink = base.startsWith('https://') ? `${base}${safePath}` : undefined;

    try {
      const response = await this.firebaseAdmin.sendEachForMulticast({
        tokens: tokens.map((t) => t.token),
        notification: {
          title: params.title,
          body: params.body,
        },
        data: dataPayload,
        ...(absoluteLink
          ? {
              webpush: {
                fcmOptions: {
                  link: absoluteLink,
                },
              },
            }
          : {}),
      });

      if (!response) {
        return { outcome: 'disabled', successCount: 0, failureCount: 0, cleanedTokenCount: 0 };
      }

      const now = new Date();
      const succeededIds: string[] = [];
      const invalidIds: string[] = [];
      let firstMessageId: string | null = null;

      response.responses.forEach((res, idx) => {
        const record = tokens[idx];
        if (!record) return;
        if (res.success) {
          succeededIds.push(record.id);
          if (!firstMessageId && res.messageId) {
            firstMessageId = res.messageId;
          }
        } else {
          const code = res.error?.code ?? '';
          if (INVALID_TOKEN_ERROR_CODES.has(code)) {
            invalidIds.push(record.id);
          }
        }
      });

      if (succeededIds.length > 0) {
        await this.prisma.deviceToken.updateMany({
          where: { id: { in: succeededIds } },
          data: { lastUsedAt: now },
        });
      }

      if (invalidIds.length > 0) {
        await this.prisma.deviceToken.updateMany({
          where: { id: { in: invalidIds } },
          data: { isActive: false, deactivatedAt: now },
        });
        this.logger.log(
          JSON.stringify({
            event: 'fcm_invalid_tokens_deactivated',
            count: invalidIds.length,
          }),
        );
      }

      const status =
        response.successCount > 0 ? NotificationStatus.SENT : NotificationStatus.FAILED;
      await this.recordLog({
        userId: params.userId,
        bookingId: params.bookingId,
        eventType: params.eventType,
        sourceEventId: params.sourceEventId,
        recipient: recipientKey,
        status,
        providerMessageId: firstMessageId,
        errorMessage:
          status === NotificationStatus.FAILED
            ? `FCM rejected ${response.failureCount} device(s).`
            : null,
        sentAt: status === NotificationStatus.SENT ? now : null,
      });

      return {
        outcome: status === NotificationStatus.SENT ? 'sent' : 'failed',
        successCount: response.successCount,
        failureCount: response.failureCount,
        cleanedTokenCount: invalidIds.length,
      };
    } catch {
      this.logger.warn(
        JSON.stringify({
          event: 'fcm_multicast_failed',
          eventType: params.eventType,
          sourceEventId: params.sourceEventId,
        }),
      );
      await this.recordLog({
        userId: params.userId,
        bookingId: params.bookingId,
        eventType: params.eventType,
        sourceEventId: params.sourceEventId,
        recipient: recipientKey,
        status: NotificationStatus.FAILED,
        providerMessageId: null,
        errorMessage: 'FCM multicast send failed.',
        sentAt: null,
      });
      return {
        outcome: 'failed',
        successCount: 0,
        failureCount: tokens.length,
        cleanedTokenCount: 0,
      };
    }
  }

  private async recordLog(params: {
    userId: string;
    bookingId?: string;
    eventType: string;
    sourceEventId: string;
    recipient: string;
    status: NotificationStatus;
    providerMessageId: string | null;
    errorMessage: string | null;
    sentAt: Date | null;
  }): Promise<void> {
    try {
      await this.prisma.notificationLog.upsert({
        where: {
          eventType_recipient_sourceEventId: {
            eventType: params.eventType,
            recipient: params.recipient,
            sourceEventId: params.sourceEventId,
          },
        },
        create: {
          userId: params.userId,
          bookingId: params.bookingId ?? null,
          channel: NotificationChannel.PUSH,
          eventType: params.eventType,
          sourceEventId: params.sourceEventId,
          recipient: params.recipient,
          status: params.status,
          attemptCount: 1,
          nextRetryAt: null,
          providerMessageId: params.providerMessageId,
          errorMessage: params.errorMessage,
          sentAt: params.sentAt,
        },
        update: {
          status: params.status,
          attemptCount: { increment: 1 },
          nextRetryAt: null,
          providerMessageId: params.providerMessageId,
          errorMessage: params.errorMessage,
          sentAt: params.sentAt,
        },
      });
    } catch {
      this.logger.warn(
        JSON.stringify({
          event: 'fcm_notification_log_persist_failed',
          eventType: params.eventType,
          sourceEventId: params.sourceEventId,
        }),
      );
    }
  }
}
