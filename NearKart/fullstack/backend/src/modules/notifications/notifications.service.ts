import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NotificationChannel, NotificationStatus } from '@prisma/client';
import { Resend } from 'resend';
import type { ValidatedEnv } from '../../config/env.validation';
import { PrismaService } from '../../prisma/prisma.service';
import {
  buildBookingCancelledCustomerEmail,
  buildBookingCancelledOwnerEmail,
  buildBookingConfirmedCustomerEmail,
  buildBookingConfirmedOwnerEmail,
  buildBookingExpiredEmail,
  buildEmailVerificationOtpEmail,
  buildLatePaymentRefundEmail,
  buildPasswordResetEmail,
  buildPaymentFailedEmail,
  buildWelcomeEmail,
  type BookingEmailContext,
  type RenderedEmailTemplate,
} from './notifications.templates';

export interface SendEmailResult {
  outcome: 'sent' | 'skipped_duplicate' | 'failed';
  providerMessageId?: string;
}

/**
 * Maps a Resend rejection to a safe, actionable reason for server logs and NotificationLog.
 * The raw provider message is never stored because it can contain account email addresses.
 */
export function describeProviderRejection(statusCode: number | null): string {
  switch (statusCode) {
    case 401:
      return 'Email provider rejected the API key (check RESEND_API_KEY).';
    case 403:
      return 'Email provider refused the sender or recipient (verify the RESEND_FROM_EMAIL domain).';
    case 422:
      return 'Email provider rejected the message format (check RESEND_FROM_EMAIL).';
    case 429:
      return 'Email provider rate limit or sending quota reached.';
    default:
      return 'Email provider rejected the delivery request.';
  }
}

export interface SendTemplateParams {
  userId?: string;
  bookingId?: string;
  recipient: string;
  sourceEventId: string;
  template: RenderedEmailTemplate;
}

/**
 * Reusable non-blocking Resend email service (NK-4, ADR-13, NEW-8).
 * - Deduplicates via unique (eventType, recipient, sourceEventId) in NotificationLog.
 * - Distinct sourceEventId values (e.g., multiple declined PAYMENT_FAILED events) send separately.
 * - Never logs OTPs, password reset tokens, API keys, or raw provider errors to clients.
 * - Never throws or rolls back caller transactions on provider failure.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly resend: Resend | null;
  private readonly fromEmail: string | null;
  private readonly frontendUrl: string;
  private readonly nodeEnv: string;

  constructor(
    private readonly configService: ConfigService<ValidatedEnv, true>,
    private readonly prisma: PrismaService,
  ) {
    const apiKey = this.configService.get('RESEND_API_KEY', { infer: true });
    const fromEmail = this.configService.get('RESEND_FROM_EMAIL', { infer: true });
    this.frontendUrl = this.configService.get('FRONTEND_URL', { infer: true });
    this.nodeEnv = this.configService.get('NODE_ENV', { infer: true });

    const hasRealKey =
      typeof apiKey === 'string' &&
      apiKey.startsWith('re_') &&
      !apiKey.includes('replace_with');

    this.resend = hasRealKey ? new Resend(apiKey) : null;
    this.fromEmail =
      typeof fromEmail === 'string' && fromEmail.trim().length > 0 ? fromEmail.trim() : null;
  }

  async sendWelcomeEmail(params: {
    userId: string;
    email: string;
    firstName: string;
  }): Promise<SendEmailResult> {
    return this.sendTemplate({
      userId: params.userId,
      recipient: params.email,
      sourceEventId: `user:${params.userId}:welcome`,
      template: buildWelcomeEmail(params.firstName, this.frontendUrl),
    });
  }

  async sendEmailVerificationOtp(params: {
    userId: string;
    email: string;
    firstName: string;
    otp: string;
    tokenId: string;
  }): Promise<SendEmailResult> {
    return this.sendTemplate({
      userId: params.userId,
      recipient: params.email,
      sourceEventId: `auth:${params.tokenId}`,
      template: buildEmailVerificationOtpEmail(params.firstName, params.otp),
    });
  }

  async sendPasswordResetLink(params: {
    userId: string;
    email: string;
    firstName: string;
    rawToken: string;
    tokenId: string;
  }): Promise<SendEmailResult> {
    const base = this.frontendUrl.replace(/\/+$/, '');
    const resetUrl = `${base}/reset-password?token=${encodeURIComponent(params.rawToken)}`;
    return this.sendTemplate({
      userId: params.userId,
      recipient: params.email,
      sourceEventId: `auth:${params.tokenId}`,
      template: buildPasswordResetEmail(params.firstName, resetUrl),
    });
  }

  async sendBookingConfirmed(params: {
    bookingId: string;
    sourceEventId: string;
    customerUserId?: string;
    customerEmail: string;
    customerContext: BookingEmailContext;
    ownerUserId?: string;
    ownerEmail: string;
    ownerContext: BookingEmailContext;
  }): Promise<void> {
    await this.sendTemplate({
      userId: params.customerUserId,
      bookingId: params.bookingId,
      recipient: params.customerEmail,
      sourceEventId: params.sourceEventId,
      template: buildBookingConfirmedCustomerEmail(params.customerContext),
    });
    await this.sendTemplate({
      userId: params.ownerUserId,
      bookingId: params.bookingId,
      recipient: params.ownerEmail,
      sourceEventId: params.sourceEventId,
      template: buildBookingConfirmedOwnerEmail(params.ownerContext),
    });
  }

  async sendBookingCancelled(params: {
    bookingId: string;
    sourceEventId: string;
    customerUserId?: string;
    customerEmail: string;
    customerContext: BookingEmailContext;
    ownerUserId?: string;
    ownerEmail: string;
    ownerContext: BookingEmailContext;
  }): Promise<void> {
    await this.sendTemplate({
      userId: params.customerUserId,
      bookingId: params.bookingId,
      recipient: params.customerEmail,
      sourceEventId: params.sourceEventId,
      template: buildBookingCancelledCustomerEmail(params.customerContext),
    });
    await this.sendTemplate({
      userId: params.ownerUserId,
      bookingId: params.bookingId,
      recipient: params.ownerEmail,
      sourceEventId: params.sourceEventId,
      template: buildBookingCancelledOwnerEmail(params.ownerContext),
    });
  }

  async sendPaymentFailed(params: {
    bookingId: string;
    userId?: string;
    email: string;
    sourceEventId: string;
    context: BookingEmailContext;
  }): Promise<SendEmailResult> {
    return this.sendTemplate({
      userId: params.userId,
      bookingId: params.bookingId,
      recipient: params.email,
      sourceEventId: params.sourceEventId,
      template: buildPaymentFailedEmail(params.context),
    });
  }

  async sendBookingExpired(params: {
    bookingId: string;
    userId?: string;
    email: string;
    sourceEventId: string;
    context: BookingEmailContext;
  }): Promise<SendEmailResult> {
    return this.sendTemplate({
      userId: params.userId,
      bookingId: params.bookingId,
      recipient: params.email,
      sourceEventId: params.sourceEventId,
      template: buildBookingExpiredEmail(params.context),
    });
  }

  async sendLatePaymentRefund(params: {
    bookingId: string;
    userId?: string;
    email: string;
    sourceEventId: string;
    context: BookingEmailContext;
  }): Promise<SendEmailResult> {
    return this.sendTemplate({
      userId: params.userId,
      bookingId: params.bookingId,
      recipient: params.email,
      sourceEventId: params.sourceEventId,
      template: buildLatePaymentRefundEmail(params.context),
    });
  }

  async sendTemplate(params: SendTemplateParams): Promise<SendEmailResult> {
    const recipient = params.recipient.trim().toLowerCase();
    const { eventType, subject, html } = params.template;

    // Deduplicate already-SENT notifications for the exact (eventType, recipient, sourceEventId).
    try {
      const existing = await this.prisma.notificationLog.findUnique({
        where: {
          eventType_recipient_sourceEventId: {
            eventType,
            recipient,
            sourceEventId: params.sourceEventId,
          },
        },
        select: { status: true, providerMessageId: true },
      });

      if (existing?.status === NotificationStatus.SENT) {
        return {
          outcome: 'skipped_duplicate',
          providerMessageId: existing.providerMessageId ?? undefined,
        };
      }
    } catch {
      this.logger.warn(
        JSON.stringify({
          event: 'notification_dedupe_lookup_failed',
          eventType,
          sourceEventId: params.sourceEventId,
        }),
      );
    }

    if (!this.resend || !this.fromEmail) {
      if (this.nodeEnv === 'production') {
        this.logger.error(
          JSON.stringify({
            event: 'email_provider_unconfigured',
            eventType,
            sourceEventId: params.sourceEventId,
          }),
        );
      } else {
        this.logger.warn(
          JSON.stringify({
            event: 'email_skipped_unconfigured',
            eventType,
            sourceEventId: params.sourceEventId,
          }),
        );
      }
      await this.recordLog({
        userId: params.userId,
        bookingId: params.bookingId,
        recipient,
        eventType,
        sourceEventId: params.sourceEventId,
        status: NotificationStatus.FAILED,
        errorMessage: 'Resend email provider is not configured.',
      });
      return { outcome: 'failed' };
    }

    try {
      const response = await this.resend.emails.send({
        from: this.fromEmail,
        to: recipient,
        subject,
        html,
      });

      if (response.error) {
        const reason = describeProviderRejection(response.error.statusCode);
        this.logger.warn(
          JSON.stringify({
            event: 'email_provider_rejected',
            eventType,
            sourceEventId: params.sourceEventId,
            providerStatus: response.error.statusCode,
            reason,
          }),
        );
        await this.recordLog({
          userId: params.userId,
          bookingId: params.bookingId,
          recipient,
          eventType,
          sourceEventId: params.sourceEventId,
          status: NotificationStatus.FAILED,
          errorMessage: reason,
        });
        return { outcome: 'failed' };
      }

      const providerMessageId = response.data?.id;
      await this.recordLog({
        userId: params.userId,
        bookingId: params.bookingId,
        recipient,
        eventType,
        sourceEventId: params.sourceEventId,
        status: NotificationStatus.SENT,
        providerMessageId,
        sentAt: new Date(),
      });
      return { outcome: 'sent', providerMessageId };
    } catch {
      this.logger.warn(
        JSON.stringify({
          event: 'email_send_exception',
          eventType,
          sourceEventId: params.sourceEventId,
        }),
      );
      await this.recordLog({
        userId: params.userId,
        bookingId: params.bookingId,
        recipient,
        eventType,
        sourceEventId: params.sourceEventId,
        status: NotificationStatus.FAILED,
        errorMessage: 'Unexpected error communicating with email provider.',
      });
      return { outcome: 'failed' };
    }
  }

  private async recordLog(params: {
    userId?: string;
    bookingId?: string;
    recipient: string;
    eventType: string;
    sourceEventId: string;
    status: NotificationStatus;
    providerMessageId?: string;
    errorMessage?: string;
    sentAt?: Date;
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
          userId: params.userId ?? null,
          bookingId: params.bookingId ?? null,
          channel: NotificationChannel.EMAIL,
          eventType: params.eventType,
          sourceEventId: params.sourceEventId,
          recipient: params.recipient,
          status: params.status,
          providerMessageId: params.providerMessageId ?? null,
          errorMessage: params.errorMessage ?? null,
          sentAt: params.sentAt ?? null,
        },
        update: {
          status: params.status,
          providerMessageId: params.providerMessageId ?? null,
          errorMessage: params.errorMessage ?? null,
          sentAt: params.sentAt ?? null,
        },
      });
    } catch {
      this.logger.warn(
        JSON.stringify({
          event: 'notification_log_persist_failed',
          eventType: params.eventType,
          sourceEventId: params.sourceEventId,
        }),
      );
    }
  }
}
