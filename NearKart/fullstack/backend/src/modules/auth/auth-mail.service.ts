import { Injectable } from '@nestjs/common';
import { NotificationsService, type SendEmailResult } from '../notifications/notifications.service';

/**
 * Thin auth email facade delegating directly to the reusable NotificationsService
 * (zero duplicated SMTP client, template, or NotificationLog logic — NK-19).
 */
@Injectable()
export class AuthMailService {
  constructor(private readonly notificationsService: NotificationsService) {}

  isEmailDeliveryEnabled(): boolean {
    return this.notificationsService.isEmailDeliveryEnabled();
  }

  async sendWelcomeEmail(params: {
    userId: string;
    email: string;
    firstName: string;
  }): Promise<void> {
    await this.notificationsService.sendWelcomeEmail(params);
  }

  async sendEmailVerificationOtp(params: {
    userId: string;
    email: string;
    firstName: string;
    otp: string;
    tokenId: string;
  }): Promise<SendEmailResult> {
    return this.notificationsService.sendEmailVerificationOtp(params);
  }

  async sendPasswordRecoveryOtp(params: {
    userId: string;
    email: string;
    firstName: string;
    otp: string;
    tokenId: string;
  }): Promise<SendEmailResult> {
    return this.notificationsService.sendPasswordRecoveryOtp(params);
  }

  async sendPasswordResetSuccess(params: {
    userId: string;
    email: string;
    firstName: string;
    tokenId: string;
    completedAtLabel?: string;
  }): Promise<SendEmailResult> {
    return this.notificationsService.sendPasswordResetSuccess(params);
  }
}
