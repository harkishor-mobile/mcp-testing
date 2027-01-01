import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { NotificationStatus } from '@prisma/client';
import type { ValidatedEnv } from '../../src/config/env.validation';
import {
  computeNextNotificationRetryAt,
  describeSmtpError,
  isValidEmailAddress,
  MAX_NOTIFICATION_RETRY_ATTEMPTS,
  NOTIFICATION_RETRY_WINDOW_MS,
  NotificationsService,
} from '../../src/modules/notifications/notifications.service';
import {
  buildBookingConfirmedCustomerEmail,
  buildWelcomeEmail,
} from '../../src/modules/notifications/notifications.templates';
import { EMAIL_COLORS } from '../../src/modules/notifications/templates/email.tokens';
import type { PrismaService } from '../../src/prisma/prisma.service';

interface LogRow {
  eventType: string;
  recipient: string;
  sourceEventId: string;
  status: NotificationStatus;
  attemptCount: number;
  nextRetryAt: Date | null;
  providerMessageId: string | null;
  errorMessage?: string | null;
  createdAt: Date;
}

function makeConfig(
  overrides: Partial<Record<string, unknown>> = {},
): ConfigService<ValidatedEnv, true> {
  const values: Record<string, unknown> = {
    EMAIL_DELIVERY_ENABLED: true,
    SMTP_HOST: 'smtp.gmail.com',
    SMTP_PORT: 587,
    SMTP_USER: 'sender@gmail.com',
    SMTP_PASSWORD: 'fake-app-password-for-unit-test',
    SMTP_SECURE: false,
    SMTP_FROM_EMAIL: 'sender@gmail.com',
    FRONTEND_URL: 'http://localhost:3000',
    NODE_ENV: 'test',
    ...overrides,
  };
  return {
    get: jest.fn((key: string) => values[key]),
  } as unknown as ConfigService<ValidatedEnv, true>;
}

function makePrisma(rows: LogRow[]) {
  return {
    notificationLog: {
      findUnique: jest.fn(
        async (args: {
          where: {
            eventType_recipient_sourceEventId: {
              eventType: string;
              recipient: string;
              sourceEventId: string;
            };
          };
        }) => {
          const k = args.where.eventType_recipient_sourceEventId;
          return (
            rows.find(
              (r) =>
                r.eventType === k.eventType &&
                r.recipient === k.recipient &&
                r.sourceEventId === k.sourceEventId,
            ) ?? null
          );
        },
      ),
      upsert: jest.fn(
        async (args: {
          create: LogRow;
          update: Partial<LogRow>;
          where: {
            eventType_recipient_sourceEventId: {
              eventType: string;
              recipient: string;
              sourceEventId: string;
            };
          };
        }) => {
          const k = args.where.eventType_recipient_sourceEventId;
          const existing = rows.find(
            (r) =>
              r.eventType === k.eventType &&
              r.recipient === k.recipient &&
              r.sourceEventId === k.sourceEventId,
          );
          if (existing) {
            Object.assign(existing, args.update);
            return existing;
          }
          rows.push({ ...args.create, createdAt: args.create.createdAt ?? new Date() });
          return args.create;
        },
      ),
    },
  } as unknown as PrismaService;
}

describe('NotificationsService (Gmail SMTP + Nodemailer)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('escapes HTML in reusable premium templates', () => {
    const welcome = buildWelcomeEmail('<script>alert(1)</script>', 'http://localhost:3000');
    expect(welcome.html).not.toContain('<script>');
    expect(welcome.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(welcome.text).toContain('Welcome to NearKart!');

    const confirmed = buildBookingConfirmedCustomerEmail({
      recipientName: 'A&B',
      businessName: '<b>Spa</b>',
      serviceName: 'Facial "Gold"',
      bookingNumber: 'NK-2026-000001',
      appointmentLocalTime: 'Jan 10, 2027 2:00 PM CST',
      totalFormatted: '$120.00',
    });
    expect(confirmed.html).not.toContain('<b>Spa</b>');
    expect(confirmed.html).toContain('&lt;b&gt;Spa&lt;/b&gt;');
    expect(confirmed.text).toContain('Booking Confirmed!');
  });

  it('delivers premium HTML + plain-text fallback via Nodemailer SMTP, deduplicates identical sourceEventId, and sends distinct PAYMENT_FAILED events separately', async () => {
    const rows: LogRow[] = [];
    const service = new NotificationsService(makeConfig(), makePrisma(rows));
    const sendMail = jest
      .fn()
      .mockResolvedValueOnce({ messageId: '<msg-1@gmail.com>', accepted: ['alice@example.com'], rejected: [] })
      .mockResolvedValueOnce({ messageId: '<msg-2@gmail.com>', accepted: ['alice@example.com'], rejected: [] });
    (service as unknown as { transporter: { sendMail: typeof sendMail; verify: jest.Mock } }).transporter = {
      sendMail,
      verify: jest.fn().mockResolvedValue(true),
    };

    const ctx = {
      recipientName: 'Alice',
      businessName: 'Austin Glow',
      serviceName: 'Facial',
      bookingNumber: 'NK-2026-000001',
      appointmentLocalTime: 'Jan 10, 2027 2:00 PM CST',
      totalFormatted: '$95.00',
    };

    const first = await service.sendPaymentFailed({
      bookingId: 'b-1',
      email: 'alice@example.com',
      sourceEventId: 'evt_fail_1',
      context: ctx,
    });
    const duplicate = await service.sendPaymentFailed({
      bookingId: 'b-1',
      email: 'alice@example.com',
      sourceEventId: 'evt_fail_1',
      context: ctx,
    });
    const secondAttempt = await service.sendPaymentFailed({
      bookingId: 'b-1',
      email: 'alice@example.com',
      sourceEventId: 'evt_fail_2',
      context: ctx,
    });

    expect(first).toEqual({ outcome: 'sent', providerMessageId: '<msg-1@gmail.com>' });
    expect(duplicate.outcome).toBe('skipped_duplicate');
    expect(secondAttempt).toEqual({ outcome: 'sent', providerMessageId: '<msg-2@gmail.com>' });
    expect(sendMail).toHaveBeenCalledTimes(2);
    const firstMail = sendMail.mock.calls[0][0] as { html: string; text: string };
    expect(firstMail.html).toContain(EMAIL_COLORS.emerald);
    expect(sendMail.mock.calls[0][0]).toMatchObject({
      attachments: [{ cid: 'nearkart-logo', contentDisposition: 'inline' }],
    });
    expect(firstMail.html).toContain('Payment could not be completed.');
    expect(firstMail.text).toContain('Payment could not be completed.');
    expect(firstMail.text).toContain('Greater Austin, TX');
    expect(rows).toHaveLength(2);
  });

  it('logs FAILED without throwing on missing config, auth failure, or connection timeout, and never logs OTPs or passwords', async () => {
    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const rows: LogRow[] = [];
    const unconfigured = new NotificationsService(
      makeConfig({ SMTP_PASSWORD: '' }),
      makePrisma(rows),
    );

    const res = await unconfigured.sendEmailVerificationOtp({
      userId: 'u-1',
      email: 'alice@example.com',
      firstName: 'Alice',
      otp: '004291',
      tokenId: 'tok-1',
    });
    expect(res.outcome).toBe('failed');
    expect(rows[0].status).toBe(NotificationStatus.FAILED);
    expect(JSON.stringify(warnSpy.mock.calls)).not.toContain('004291');

    const configured = new NotificationsService(makeConfig(), makePrisma(rows));
    (configured as unknown as { transporter: { sendMail: jest.Mock; verify: jest.Mock } }).transporter = {
      sendMail: jest.fn().mockRejectedValue(Object.assign(new Error('535 bad app password'), { code: 'EAUTH' })),
      verify: jest.fn().mockRejectedValue(Object.assign(new Error('535 bad app password'), { code: 'EAUTH' })),
    };
    const health = await configured.verifyConnection();
    expect(health.status).toBe('failed');
    expect(health.reason).toContain('authentication');

    const recoveryRes = await configured.sendPasswordRecoveryOtp({
      userId: 'u-1',
      email: 'alice@example.com',
      firstName: 'Alice',
      otp: '083417',
      tokenId: 'tok-2',
    });
    expect(recoveryRes.outcome).toBe('failed');
    expect(rows[1].errorMessage).toContain('authentication');
    const serialized = JSON.stringify([rows, warnSpy.mock.calls]);
    expect(serialized).not.toContain('083417');
    expect(serialized).not.toContain('fake-app-password-for-unit-test');
    expect(serialized).not.toContain('535 bad app password');

    expect(describeSmtpError({ code: 'ETIMEDOUT' })).toContain('Could not connect');
  });

  it('defers ALL outbound emails without instantiating SMTP or writing logs when EMAIL_DELIVERY_ENABLED=false', async () => {
    const logSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const rows: LogRow[] = [];
    const prisma = makePrisma(rows);
    const service = new NotificationsService(
      makeConfig({ EMAIL_DELIVERY_ENABLED: false }),
      prisma,
    );

    expect(service.isEmailDeliveryEnabled()).toBe(false);
    expect((service as unknown as { transporter: unknown }).transporter).toBeNull();
    expect(await service.verifyConnection()).toEqual({ status: 'deferred' });

    const otpRes = await service.sendEmailVerificationOtp({
      userId: 'u-1',
      email: 'alice@example.com',
      firstName: 'Alice',
      otp: '004291',
      tokenId: 'tok-deferred-1',
    });
    const recoveryRes = await service.sendPasswordRecoveryOtp({
      userId: 'u-1',
      email: 'alice@example.com',
      firstName: 'Alice',
      otp: '083417',
      tokenId: 'tok-deferred-2',
    });
    const successRes = await service.sendPasswordResetSuccess({
      userId: 'u-1',
      email: 'alice@example.com',
      firstName: 'Alice',
      tokenId: 'tok-deferred-3',
    });

    expect(otpRes).toEqual({ outcome: 'deferred' });
    expect(recoveryRes).toEqual({ outcome: 'deferred' });
    expect(successRes).toEqual({ outcome: 'deferred' });
    expect(rows).toHaveLength(0);
    expect(prisma.notificationLog.upsert).not.toHaveBeenCalled();
    expect(JSON.stringify(logSpy.mock.calls)).not.toContain('004291');
    expect(JSON.stringify(logSpy.mock.calls)).not.toContain('083417');
  });

  it('sends premium OTP recovery email with NO reset link and sends Password Reset Successful email with HTML + text', async () => {
    const rows: LogRow[] = [];
    const service = new NotificationsService(makeConfig(), makePrisma(rows));
    const sendMail = jest.fn().mockResolvedValue({
      messageId: '<auth-1@gmail.com>',
      accepted: ['alice@example.com'],
      rejected: [],
    });
    (service as unknown as { transporter: { sendMail: typeof sendMail; verify: jest.Mock } }).transporter = {
      sendMail,
      verify: jest.fn().mockResolvedValue(true),
    };

    await service.sendPasswordRecoveryOtp({
      userId: 'u-1',
      email: 'alice@example.com',
      firstName: 'Alice',
      otp: '007412',
      tokenId: 'tok-rec-1',
    });
    const recMail = sendMail.mock.calls[0][0] as { subject: string; html: string; text: string };
    expect(recMail.html).not.toContain('nk-otp-cell');
    expect(recMail.html.match(/007412/g) ?? []).toHaveLength(1);
    // The only link is the Help Center: a recovery email never carries a reset link.
    const helpUrl = `${service.getBrandOptions().appUrl}/help`;
    expect(recMail.html.match(/<a\s+href="([^"]+)"/gi)).toEqual([`<a href="${helpUrl}"`]);
    expect(recMail.html).not.toMatch(/reset-password|token=/i);
    expect(recMail.text.match(/007412/g) ?? []).toHaveLength(1);
    expect(recMail.text.match(/https?:\/\/\S+/gi)).toEqual([helpUrl]);

    await service.sendPasswordResetSuccess({
      userId: 'u-1',
      email: 'alice@example.com',
      firstName: 'Alice',
      tokenId: 'tok-rec-2',
      completedAtLabel: 'Jan 1, 2027, 11:30 AM CST',
    });
    const okMail = sendMail.mock.calls[1][0] as { subject: string; html: string; text: string };
    expect(okMail.html).toContain('Your password has been updated.');
    expect(okMail.html).toContain('Go to Login');
    expect(okMail.text).toContain('Your password has been updated.');
    expect(okMail.text).toContain('/login');
  });

  it('uses SMTP_USER strictly for auth, SMTP_FROM_EMAIL strictly for from, sends only to intended recipients with zero CC/BCC, and rejects invalid recipients', async () => {
    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const rows: LogRow[] = [];
    const service = new NotificationsService(
      makeConfig({
        SMTP_USER: 'smtp-auth@gmail.com',
        SMTP_FROM_EMAIL: 'noreply@nearkart.example',
      }),
      makePrisma(rows),
    );
    const sendMail = jest.fn().mockImplementation(async (opts: { to: string }) => ({
      messageId: `<id-${opts.to}>`,
      accepted: [opts.to],
      rejected: [],
    }));
    (service as unknown as { transporter: { sendMail: typeof sendMail; verify: jest.Mock } }).transporter = {
      sendMail,
      verify: jest.fn().mockResolvedValue(true),
    };

    // Auth email goes strictly to customer email
    await service.sendEmailVerificationOtp({
      userId: 'u-cust',
      email: 'Customer@OtherDomain.Example',
      firstName: 'Maya',
      otp: '004291',
      tokenId: 'tok-sep-1',
    });
    const authMail = sendMail.mock.calls[0][0] as Record<string, unknown>;
    expect(authMail.from).toBe('noreply@nearkart.example');
    expect(authMail.to).toBe('customer@otherdomain.example');
    expect(authMail.cc).toBeUndefined();
    expect(authMail.bcc).toBeUndefined();
    expect(rows[0].recipient).toBe('customer@otherdomain.example');

    // Booking notification sends separately to customer and owner — never copies SMTP_USER
    const baseCtx = {
      recipientName: 'User',
      businessName: 'Calm Spa',
      serviceName: 'Facial',
      bookingNumber: 'NK-2027-777',
      appointmentLocalTime: 'Fri 2:00 PM CST',
      totalFormatted: '$95.00',
    };
    await service.sendBookingConfirmed({
      bookingId: 'bkg-777',
      sourceEventId: 'evt-777',
      customerEmail: 'customer@otherdomain.example',
      customerContext: baseCtx,
      ownerEmail: 'owner@studio.example',
      ownerContext: baseCtx,
    });
    expect(sendMail).toHaveBeenCalledTimes(3);
    expect((sendMail.mock.calls[1][0] as Record<string, unknown>).to).toBe(
      'customer@otherdomain.example',
    );
    expect((sendMail.mock.calls[2][0] as Record<string, unknown>).to).toBe('owner@studio.example');
    for (const [call] of sendMail.mock.calls as Array<[Record<string, unknown>]>) {
      expect(call.cc).toBeUndefined();
      expect(call.bcc).toBeUndefined();
      expect(call.to).not.toBe('smtp-auth@gmail.com');
    }

    // Blank, malformed, and CRLF-injected recipients fail closed — never fallback to SMTP_USER
    for (const badRecipient of ['', '   ', 'not-an-email', 'a@b', 'bad@example.com\r\nBcc:evil@x.com']) {
      expect(isValidEmailAddress(badRecipient.trim())).toBe(false);
      const result = await service.sendWelcomeEmail({
        userId: 'u-bad',
        email: badRecipient,
        firstName: 'Bad',
      });
      expect(result).toEqual({ outcome: 'failed' });
    }
    expect(sendMail).toHaveBeenCalledTimes(3);
    expect(warnSpy).toHaveBeenCalled();
    expect(JSON.stringify(warnSpy.mock.calls)).not.toContain('evil@x.com');
    expect(JSON.stringify(rows)).not.toContain('smtp-auth@gmail.com');
  });

  it('tracks retry attemptCount/nextRetryAt with backoff, stops after 5 attempts or 24h, and never retries OTPs', async () => {
    const base = new Date('2027-01-01T12:00:00.000Z');
    // Eligible payment/refund events get backoff up to attempt 4; attempt 5 stops retrying
    expect(
      computeNextNotificationRetryAt({
        eventType: 'BOOKING_CONFIRMED_CUSTOMER',
        attemptCount: 1,
        createdAt: base,
        now: base,
      })?.getTime(),
    ).toBe(base.getTime() + 5 * 60_000);
    expect(
      computeNextNotificationRetryAt({
        eventType: 'REFUND_PROCESSED',
        attemptCount: 4,
        createdAt: base,
        now: base,
      })?.getTime(),
    ).toBe(base.getTime() + 2 * 60 * 60_000);
    expect(
      computeNextNotificationRetryAt({
        eventType: 'REFUND_PROCESSED',
        attemptCount: MAX_NOTIFICATION_RETRY_ATTEMPTS,
        createdAt: base,
        now: base,
      }),
    ).toBeNull();
    // Beyond 24h window stops retrying
    expect(
      computeNextNotificationRetryAt({
        eventType: 'BOOKING_CONFIRMED_CUSTOMER',
        attemptCount: 1,
        createdAt: base,
        now: new Date(base.getTime() + NOTIFICATION_RETRY_WINDOW_MS),
      }),
    ).toBeNull();
    // Auth OTPs are never eligible for background retries
    expect(
      computeNextNotificationRetryAt({
        eventType: 'EMAIL_VERIFICATION_OTP',
        attemptCount: 1,
        createdAt: base,
        now: base,
      }),
    ).toBeNull();

    // Full fail -> retry -> SENT lifecycle via sendRefundProcessed
    const rows: LogRow[] = [];
    const service = new NotificationsService(makeConfig(), makePrisma(rows));
    const sendMail = jest
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('temp'), { responseCode: 421 }))
      .mockResolvedValueOnce({
        messageId: '<refund-ok@gmail.com>',
        accepted: ['maya@example.com'],
        rejected: [],
      });
    (service as unknown as { transporter: { sendMail: typeof sendMail; verify: jest.Mock } }).transporter = {
      sendMail,
      verify: jest.fn().mockResolvedValue(true),
    };

    const payload = {
      bookingId: 'bkg-ref-1',
      email: 'maya@example.com',
      sourceEventId: 'refund:ref-1:succeeded',
      context: {
        recipientName: 'Maya',
        businessName: 'Sage Studio',
        serviceName: 'Facial',
        bookingNumber: 'NK-2027-REF1',
        appointmentLocalTime: 'Jan 12, 2027 2:00 PM CST',
        totalFormatted: '$95.00',
        refundFormatted: '$95.00',
        currency: 'USD',
        refundStatusLabel: 'Refunded',
        refundReference: 're_test_1',
        reason: 'Customer cancellation',
      },
    };

    const first = await service.sendRefundProcessed(payload);
    expect(first.outcome).toBe('failed');
    expect(rows[0].status).toBe(NotificationStatus.FAILED);
    expect(rows[0].attemptCount).toBe(1);
    expect(rows[0].nextRetryAt).toBeInstanceOf(Date);

    const retry = await service.sendRefundProcessed(payload);
    expect(retry).toEqual({ outcome: 'sent', providerMessageId: '<refund-ok@gmail.com>' });
    expect(rows[0].status).toBe(NotificationStatus.SENT);
    expect(rows[0].attemptCount).toBe(2);
    expect(rows[0].nextRetryAt).toBeNull();

    // Never resends once SENT (accepted by Gmail SMTP)
    const afterSent = await service.sendRefundProcessed(payload);
    expect(afterSent.outcome).toBe('skipped_duplicate');
    expect(sendMail).toHaveBeenCalledTimes(2);
  });
});
