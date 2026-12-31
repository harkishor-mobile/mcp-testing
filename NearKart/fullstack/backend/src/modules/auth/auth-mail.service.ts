import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NotificationChannel, NotificationStatus } from '@prisma/client';
import { Resend } from 'resend';
import type { ValidatedEnv } from '../../config/env.validation';
import { PrismaService } from '../../prisma/prisma.service';
import { escapeHtml } from './auth.crypto';

/**
 * Lightweight transactional email helper scoped strictly to NK-3 auth emails
 * (verification OTP & password reset). Full template/notification suite belongs to NK-4.
 */
@Injectable()
export class AuthMailService {
  private readonly logger = new Logger(AuthMailService.name);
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
    this.fromEmail = typeof fromEmail === 'string' && fromEmail.length > 0 ? fromEmail : null;
  }

  async sendEmailVerificationOtp(params: {
    userId: string;
    email: string;
    firstName: string;
    otp: string;
    tokenId: string;
  }): Promise<void> {
    const safeName = escapeHtml(params.firstName);
    const subject = 'Verify your NearKart email address';
    const html = `<p>Hi ${safeName},</p><p>Your NearKart email verification code is:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px;">${escapeHtml(params.otp)}</p><p>This code expires in 15 minutes and can only be used once.</p>`;

    await this.sendAndLog({
      userId: params.userId,
      recipient: params.email,
      eventType: 'EMAIL_VERIFICATION_OTP',
      sourceEventId: `auth:${params.tokenId}`,
      subject,
      html,
    });
  }

  async sendPasswordResetLink(params: {
    userId: string;
    email: string;
    firstName: string;
    rawToken: string;
    tokenId: string;
  }): Promise<void> {
    const safeName = escapeHtml(params.firstName);
    const base = this.frontendUrl.replace(/\/+$/, '');
    const resetUrl = `${base}/reset-password?token=${encodeURIComponent(params.rawToken)}`;
    const subject = 'Reset your NearKart password';
    const html = `<p>Hi ${safeName},</p><p>Click the link below to reset your NearKart password (expires in 1 hour, single-use):</p><p><a href="${escapeHtml(resetUrl)}">Reset Password</a></p><p>If you did not request this, you can safely ignore this email.</p>`;

    await this.sendAndLog({
      userId: params.userId,
      recipient: params.email,
      eventType: 'PASSWORD_RESET_LINK',
      sourceEventId: `auth:${params.tokenId}`,
      subject,
      html,
    });
  }

  private async sendAndLog(params: {
    userId: string;
    recipient: string;
    eventType: string;
    sourceEventId: string;
    subject: string;
    html: string;
  }): Promise<void> {
    if (!this.resend || !this.fromEmail) {
      // Never log raw OTPs or reset tokens outside explicit local dev note.
      if (this.nodeEnv === 'production') {
        this.logger.error(
          JSON.stringify({
            event: 'auth_email_unconfigured',
            eventType: params.eventType,
            sourceEventId: params.sourceEventId,
          }),
        );
      } else {
        this.logger.warn(
          JSON.stringify({
            event: 'auth_email_skipped_no_resend_key',
            eventType: params.eventType,
            sourceEventId: params.sourceEventId,
          }),
        );
      }
      await this.recordLog({
        ...params,
        status: NotificationStatus.FAILED,
        errorMessage: 'Resend API key not configured.',
      });
      return;
    }

    try {
      const response = await this.resend.emails.send({
        from: this.fromEmail,
        to: params.recipient,
        subject: params.subject,
        html: params.html,
      });

      if (response.error) {
        await this.recordLog({
          ...params,
          status: NotificationStatus.FAILED,
          errorMessage: response.error.message,
        });
        return;
      }

      await this.recordLog({
        ...params,
        status: NotificationStatus.SENT,
        providerMessageId: response.data?.id,
        sentAt: new Date(),
      });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Unknown Resend error';
      this.logger.warn(
        JSON.stringify({
          event: 'auth_email_failed',
          eventType: params.eventType,
          sourceEventId: params.sourceEventId,
          error: msg,
        }),
      );
      await this.recordLog({
        ...params,
        status: NotificationStatus.FAILED,
        errorMessage: msg,
      });
    }
  }

  private async recordLog(params: {
    userId: string;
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
          userId: params.userId,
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
      // Email audit failure must never abort core auth flows.
      this.logger.warn('Failed to persist NotificationLog record for auth email.');
    }
  }
}
