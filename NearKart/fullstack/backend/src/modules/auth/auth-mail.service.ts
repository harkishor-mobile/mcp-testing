import { Injectable } from '@nestjs/common';
import { NotificationsService, type SendEmailResult } from '../notifications/notifications.service';

/**
 * Thin auth email facade delegating directly to the reusable NotificationsService
 * (zero duplicated Resend client, template, or NotificationLog logic — NK-4).
 */
@Injectable()
export class AuthMailService {
  constructor(private readonly notificationsService: NotificationsService) {}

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

  async sendPasswordResetLink(params: {
    userId: string;
    email: string;
    firstName: string;
    rawToken: string;
    tokenId: string;
  }): Promise<void> {
    await this.notificationsService.sendPasswordResetLink(params);
  }
}
