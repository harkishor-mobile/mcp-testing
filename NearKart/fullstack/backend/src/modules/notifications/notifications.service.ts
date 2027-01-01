import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NotificationChannel, NotificationStatus } from '@prisma/client';
import { createTransport, type Transporter } from 'nodemailer';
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
  buildPasswordRecoveryOtpEmail,
  buildPasswordResetSuccessEmail,
  buildPaymentFailedEmail,
  buildRefundProcessedEmail,
  buildWelcomeEmail,
  type BookingEmailContext,
  type RenderedEmailTemplate,
} from './notifications.templates';
import { EMAIL_LOGO_ATTACHMENT, type EmailBrandOptions } from './templates';

export interface SendEmailResult {
  outcome: 'sent' | 'skipped_duplicate' | 'deferred' | 'failed';
  providerMessageId?: string;
}

export interface SmtpHealthResult {
  status: 'ok' | 'deferred' | 'unconfigured' | 'failed';
  reason?: string;
}

export interface SendTemplateParams {
  userId?: string;
  bookingId?: string;
  recipient: string;
  sourceEventId: string;
  template: RenderedEmailTemplate;
}

const EMAIL_ADDRESS_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const RETRYABLE_EMAIL_EVENT_TYPES = [
  'BOOKING_CONFIRMED_CUSTOMER',
  'BOOKING_CONFIRMED_OWNER',
  'BOOKING_CANCELLED_CUSTOMER',
  'BOOKING_CANCELLED_OWNER',
  'PAYMENT_FAILED',
  'BOOKING_EXPIRED',
  'LATE_PAYMENT_REFUND',
  'REFUND_PROCESSED',
] as const;

export const MAX_NOTIFICATION_RETRY_ATTEMPTS = 5;
export const NOTIFICATION_RETRY_WINDOW_MS = 24 * 60 * 60 * 1000;
const RETRY_BACKOFF_MS = [
  5 * 60_000,
  15 * 60_000,
  45 * 60_000,
  2 * 60 * 60_000,
] as const;

const RETRYABLE_EMAIL_EVENT_TYPE_SET = new Set<string>(RETRYABLE_EMAIL_EVENT_TYPES);

/**
 * Computes the next retry timestamp for a failed eligible payment/booking/refund email.
 * Returns null once MAX_NOTIFICATION_RETRY_ATTEMPTS (5) or the 24-hour window is exceeded.
 */
export function computeNextNotificationRetryAt(params: {
  eventType: string;
  attemptCount: number;
  createdAt: Date;
  now?: Date;
}): Date | null {
  if (!RETRYABLE_EMAIL_EVENT_TYPE_SET.has(params.eventType)) {
    return null;
  }
  if (params.attemptCount >= MAX_NOTIFICATION_RETRY_ATTEMPTS) {
    return null;
  }
  const nowMs = (params.now ?? new Date()).getTime();
  const delayMs =
    RETRY_BACKOFF_MS[Math.min(Math.max(params.attemptCount - 1, 0), RETRY_BACKOFF_MS.length - 1)];
  const candidateMs = nowMs + delayMs;
  const deadlineMs = params.createdAt.getTime() + NOTIFICATION_RETRY_WINDOW_MS;
  if (candidateMs > deadlineMs) {
    return null;
  }
  return new Date(candidateMs);
}

/**
 * Validates that a normalized recipient address is non-empty, syntactically valid,
 * and free of CR/LF header-injection characters. Never falls back to SMTP_USER.
 */
export function isValidEmailAddress(email: string): boolean {
  if (!email || email.length > 255 || /[\r\n]/.test(email)) {
    return false;
  }
  return EMAIL_ADDRESS_PATTERN.test(email);
}

/**
 * Maps a Nodemailer / SMTP error to a safe, actionable reason for logs and NotificationLog.
 * Never logs or returns raw SMTP responses, passwords, emails, OTPs, or tokens.
 */
export function describeSmtpError(error: unknown): string {
  const err =
    error && typeof error === 'object'
      ? (error as { code?: string; responseCode?: number })
      : {};
  const code = typeof err.code === 'string' ? err.code : '';
  const responseCode = typeof err.responseCode === 'number' ? err.responseCode : 0;

  if (code === 'EAUTH' || responseCode === 535 || responseCode === 534) {
    return 'SMTP authentication failed (check SMTP_USER and Google App Password).';
  }
  if (
    code === 'ECONNECTION' ||
    code === 'ETIMEDOUT' ||
    code === 'ESOCKET' ||
    code === 'ECONNREFUSED' ||
    code === 'EDNS' ||
    code === 'ENOTFOUND'
  ) {
    return 'Could not connect to SMTP server (check SMTP_HOST, SMTP_PORT, and network).';
  }
  if (code === 'EENVELOPE' || code === 'EMESSAGE' || responseCode === 550 || responseCode === 553) {
    return 'SMTP server rejected sender or recipient address.';
  }
  if (responseCode === 421 || responseCode === 450 || responseCode === 454) {
    return 'SMTP server temporarily unavailable or rate-limited.';
  }
  return 'SMTP server failed to send the email.';
}

/**
 * Reusable non-blocking Gmail SMTP email service powered by Nodemailer (NK-19, ADR-13, NEW-8).
 * - Controlled strictly by EMAIL_DELIVERY_ENABLED (no outbound SMTP requests when false).
 * - Uses STARTTLS on port 587 with explicit connection, greeting, and socket timeouts.
 * - Deduplicates via unique (eventType, recipient, sourceEventId) in NotificationLog.
 * - Never logs SMTP credentials, OTPs, password reset tokens, or raw provider errors.
 * - Never throws or rolls back caller transactions on delivery failure.
 */
@Injectable()
export class NotificationsService implements OnModuleInit {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly emailDeliveryEnabled: boolean;
  private readonly transporter: Transporter | null;
  private readonly fromEmail: string | null;
  private readonly frontendUrl: string;
  private readonly nodeEnv: string;

  constructor(
    private readonly configService: ConfigService<ValidatedEnv, true>,
    private readonly prisma: PrismaService,
  ) {
    this.emailDeliveryEnabled =
      this.configService.get('EMAIL_DELIVERY_ENABLED', { infer: true }) === true;
    this.frontendUrl = this.configService.get('FRONTEND_URL', { infer: true });
    this.nodeEnv = this.configService.get('NODE_ENV', { infer: true });

    const host = this.configService.get('SMTP_HOST', { infer: true });
    const port = this.configService.get('SMTP_PORT', { infer: true });
    const user = this.configService.get('SMTP_USER', { infer: true });
    const pass = this.configService.get('SMTP_PASSWORD', { infer: true });
    const secure = this.configService.get('SMTP_SECURE', { infer: true }) === true;
    const configuredFrom = this.configService.get('SMTP_FROM_EMAIL', { infer: true });

    const hasSmtpConfig =
      typeof host === 'string' &&
      host.trim().length > 0 &&
      typeof port === 'number' &&
      port > 0 &&
      typeof user === 'string' &&
      user.trim().length > 0 &&
      typeof pass === 'string' &&
      pass.trim().length > 0;

    // Never instantiate an SMTP transporter while email delivery is deferred.
    this.transporter =
      this.emailDeliveryEnabled && hasSmtpConfig
        ? createTransport({
            host: host.trim(),
            port,
            secure,
            requireTLS: !secure && port === 587,
            auth: {
              user: user.trim(),
              pass,
            },
            connectionTimeout: 10_000,
            greetingTimeout: 10_000,
            socketTimeout: 15_000,
          })
        : null;

    const fromCandidate =
      typeof configuredFrom === 'string' && configuredFrom.trim().length > 0
        ? configuredFrom.trim()
        : typeof user === 'string' && user.trim().length > 0
          ? user.trim()
          : null;
    this.fromEmail = fromCandidate;
  }

  async onModuleInit(): Promise<void> {
    if (!this.emailDeliveryEnabled || this.nodeEnv === 'test') {
      return;
    }
    const result = await this.verifyConnection();
    if (result.status === 'ok') {
      this.logger.log(JSON.stringify({ event: 'smtp_connection_verified' }));
    } else {
      this.logger.warn(
        JSON.stringify({
          event: 'smtp_connection_verification_failed',
          status: result.status,
          reason: result.reason,
        }),
      );
    }
  }

  isEmailDeliveryEnabled(): boolean {
    return this.emailDeliveryEnabled;
  }

  async verifyConnection(): Promise<SmtpHealthResult> {
    if (!this.emailDeliveryEnabled) {
      return { status: 'deferred' };
    }
    if (!this.transporter || !this.fromEmail) {
      return { status: 'unconfigured', reason: 'SMTP configuration is incomplete.' };
    }
    try {
      await this.transporter.verify();
      return { status: 'ok' };
    } catch (error) {
      return { status: 'failed', reason: describeSmtpError(error) };
    }
  }

  getBrandOptions(): EmailBrandOptions {
    return {
      appUrl: this.frontendUrl,
      helpUrl: `${this.frontendUrl.replace(/\/+$/, '')}/help`,
    };
  }

  buildBookingDetailsUrl(bookingId: string): string {
    const base = this.frontendUrl.replace(/\/+$/, '');
    return `${base}/dashboard/bookings/${encodeURIComponent(bookingId)}`;
  }

  async sendWelcomeEmail(params: {
    userId: string;
    email: string;
    firstName: string;
  }): Promise<SendEmailResult> {
    const base = this.frontendUrl.replace(/\/+$/, '');
    return this.sendTemplate({
      userId: params.userId,
      recipient: params.email,
      sourceEventId: `user:${params.userId}:welcome`,
      template: buildWelcomeEmail(params.firstName, `${base}/search`, this.getBrandOptions()),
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
      template: buildEmailVerificationOtpEmail(
        params.firstName,
        params.otp,
        this.getBrandOptions(),
      ),
    });
  }

  async sendPasswordRecoveryOtp(params: {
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
      template: buildPasswordRecoveryOtpEmail(
        params.firstName,
        params.otp,
        this.getBrandOptions(),
      ),
    });
  }

  async sendPasswordResetSuccess(params: {
    userId: string;
    email: string;
    firstName: string;
    tokenId: string;
    completedAtLabel?: string;
  }): Promise<SendEmailResult> {
    const base = this.frontendUrl.replace(/\/+$/, '');
    return this.sendTemplate({
      userId: params.userId,
      recipient: params.email,
      sourceEventId: `auth:${params.tokenId}:reset-success`,
      template: buildPasswordResetSuccessEmail(
        params.firstName,
        `${base}/login`,
        params.completedAtLabel,
        this.getBrandOptions(),
      ),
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
    const brand = this.getBrandOptions();
    const bookingDetailsUrl =
      params.customerContext.bookingDetailsUrl ?? this.buildBookingDetailsUrl(params.bookingId);
    await this.sendTemplate({
      userId: params.customerUserId,
      bookingId: params.bookingId,
      recipient: params.customerEmail,
      sourceEventId: params.sourceEventId,
      template: buildBookingConfirmedCustomerEmail(
        { ...params.customerContext, bookingDetailsUrl },
        brand,
      ),
    });
    await this.sendTemplate({
      userId: params.ownerUserId,
      bookingId: params.bookingId,
      recipient: params.ownerEmail,
      sourceEventId: params.sourceEventId,
      template: buildBookingConfirmedOwnerEmail(params.ownerContext, brand),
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
    const brand = this.getBrandOptions();
    await this.sendTemplate({
      userId: params.customerUserId,
      bookingId: params.bookingId,
      recipient: params.customerEmail,
      sourceEventId: params.sourceEventId,
      template: buildBookingCancelledCustomerEmail(params.customerContext, brand),
    });
    await this.sendTemplate({
      userId: params.ownerUserId,
      bookingId: params.bookingId,
      recipient: params.ownerEmail,
      sourceEventId: params.sourceEventId,
      template: buildBookingCancelledOwnerEmail(params.ownerContext, brand),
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
      template: buildPaymentFailedEmail(
        {
          ...params.context,
          retryUrl: params.context.retryUrl ?? this.buildBookingDetailsUrl(params.bookingId),
        },
        this.getBrandOptions(),
      ),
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
      template: buildBookingExpiredEmail(params.context, this.getBrandOptions()),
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
      template: buildLatePaymentRefundEmail(params.context, this.getBrandOptions()),
    });
  }

  async sendRefundProcessed(params: {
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
      template: buildRefundProcessedEmail(
        {
          ...params.context,
          bookingDetailsUrl:
            params.context.bookingDetailsUrl ?? this.buildBookingDetailsUrl(params.bookingId),
        },
        this.getBrandOptions(),
      ),
    });
  }

  async sendTemplate(params: SendTemplateParams): Promise<SendEmailResult> {
    const rawRecipient = typeof params.recipient === 'string' ? params.recipient : '';
    const recipient = rawRecipient.trim().toLowerCase();
    const { eventType, subject, html, text } = params.template;

    // Fail closed on blank, malformed, or header-injected recipient addresses.
    // Never fall back to SMTP_USER or SMTP_FROM_EMAIL as a recipient.
    if (!isValidEmailAddress(recipient)) {
      this.logger.warn(
        JSON.stringify({
          event: 'email_recipient_invalid',
          eventType,
          sourceEventId: params.sourceEventId,
        }),
      );
      return { outcome: 'failed' };
    }

    // Outbound email delivery disabled gate: zero network calls, zero fake SENT logs.
    if (!this.emailDeliveryEnabled) {
      this.logger.log(
        JSON.stringify({
          event: 'email_delivery_deferred',
          eventType,
          sourceEventId: params.sourceEventId,
        }),
      );
      return { outcome: 'deferred' };
    }

    // Deduplicate already-SENT (SMTP-accepted) notifications for (eventType, recipient, sourceEventId).
    // Note: Gmail SMTP confirms synchronous server acceptance (250 OK + messageId), not inbox delivery.
    let existingLog: {
      status: NotificationStatus;
      providerMessageId: string | null;
      attemptCount: number;
      createdAt: Date;
    } | null = null;
    try {
      existingLog = await this.prisma.notificationLog.findUnique({
        where: {
          eventType_recipient_sourceEventId: {
            eventType,
            recipient,
            sourceEventId: params.sourceEventId,
          },
        },
        select: {
          status: true,
          providerMessageId: true,
          attemptCount: true,
          createdAt: true,
        },
      });

      if (existingLog?.status === NotificationStatus.SENT) {
        return {
          outcome: 'skipped_duplicate',
          providerMessageId: existingLog.providerMessageId ?? undefined,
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

    const now = new Date();
    const nextAttemptCount = (existingLog?.attemptCount ?? 0) + 1;
    const logCreatedAt = existingLog?.createdAt ?? now;
    const failedNextRetryAt = computeNextNotificationRetryAt({
      eventType,
      attemptCount: nextAttemptCount,
      createdAt: logCreatedAt,
      now,
    });

    if (!this.transporter || !this.fromEmail) {
      if (this.nodeEnv === 'production') {
        this.logger.error(
          JSON.stringify({
            event: 'smtp_provider_unconfigured',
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
        attemptCount: nextAttemptCount,
        nextRetryAt: failedNextRetryAt,
        errorMessage: 'SMTP email provider is not configured.',
      });
      return { outcome: 'failed' };
    }

    try {
      const info = await this.transporter.sendMail({
        from: this.fromEmail,
        to: recipient,
        subject,
        html,
        text,
        attachments: [EMAIL_LOGO_ATTACHMENT],
      });

      const rejected = Array.isArray(info.rejected) ? info.rejected : [];
      if (rejected.length > 0 && (!info.accepted || info.accepted.length === 0)) {
        const reason = 'SMTP server rejected recipient address.';
        this.logger.warn(
          JSON.stringify({
            event: 'smtp_recipient_rejected',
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
          attemptCount: nextAttemptCount,
          nextRetryAt: failedNextRetryAt,
          errorMessage: reason,
        });
        return { outcome: 'failed' };
      }

      const providerMessageId =
        typeof info.messageId === 'string' && info.messageId.trim().length > 0
          ? info.messageId.trim()
          : undefined;
      await this.recordLog({
        userId: params.userId,
        bookingId: params.bookingId,
        recipient,
        eventType,
        sourceEventId: params.sourceEventId,
        status: NotificationStatus.SENT,
        attemptCount: nextAttemptCount,
        nextRetryAt: null,
        providerMessageId,
        sentAt: now,
      });
      return { outcome: 'sent', providerMessageId };
    } catch (error) {
      const reason = describeSmtpError(error);
      this.logger.warn(
        JSON.stringify({
          event: 'smtp_send_failed',
          eventType,
          sourceEventId: params.sourceEventId,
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
        attemptCount: nextAttemptCount,
        nextRetryAt: failedNextRetryAt,
        errorMessage: reason,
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
    attemptCount: number;
    nextRetryAt: Date | null;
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
          attemptCount: params.attemptCount,
          nextRetryAt: params.nextRetryAt,
          providerMessageId: params.providerMessageId ?? null,
          errorMessage: params.errorMessage ?? null,
          sentAt: params.sentAt ?? null,
        },
        update: {
          status: params.status,
          attemptCount: params.attemptCount,
          nextRetryAt: params.nextRetryAt,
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
