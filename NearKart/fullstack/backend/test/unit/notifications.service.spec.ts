import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { NotificationStatus } from '@prisma/client';
import type { ValidatedEnv } from '../../src/config/env.validation';
import {
  describeSmtpError,
  NotificationsService,
} from '../../src/modules/notifications/notifications.service';
import {
  buildBookingConfirmedCustomerEmail,
  buildWelcomeEmail,
} from '../../src/modules/notifications/notifications.templates';
import type { PrismaService } from '../../src/prisma/prisma.service';

interface LogRow {
  eventType: string;
  recipient: string;
  sourceEventId: string;
  status: NotificationStatus;
  providerMessageId: string | null;
  errorMessage?: string | null;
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
          rows.push({ ...args.create });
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

  it('escapes HTML in reusable templates', () => {
    const welcome = buildWelcomeEmail('<script>alert(1)</script>', 'http://localhost:3000');
    expect(welcome.html).not.toContain('<script>');
    expect(welcome.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');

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
  });

  it('delivers via Nodemailer SMTP, deduplicates identical sourceEventId, and sends distinct PAYMENT_FAILED events separately', async () => {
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
    expect(rows).toHaveLength(2);
  });

  it('logs FAILED without throwing on missing config, auth failure, or connection timeout, and never logs OTPs/tokens/passwords', async () => {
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

    const resetRes = await configured.sendPasswordResetLink({
      userId: 'u-1',
      email: 'alice@example.com',
      firstName: 'Alice',
      rawToken: 'super-secret-reset-token-123456',
      tokenId: 'tok-2',
    });
    expect(resetRes.outcome).toBe('failed');
    expect(rows[1].errorMessage).toContain('authentication');
    const serialized = JSON.stringify([rows, warnSpy.mock.calls]);
    expect(serialized).not.toContain('super-secret-reset-token-123456');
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
    const resetRes = await service.sendPasswordResetLink({
      userId: 'u-1',
      email: 'alice@example.com',
      firstName: 'Alice',
      rawToken: 'secret-reset-token-deferred',
      tokenId: 'tok-deferred-2',
    });

    expect(otpRes).toEqual({ outcome: 'deferred' });
    expect(resetRes).toEqual({ outcome: 'deferred' });
    expect(rows).toHaveLength(0);
    expect(prisma.notificationLog.upsert).not.toHaveBeenCalled();
    expect(JSON.stringify(logSpy.mock.calls)).not.toContain('004291');
    expect(JSON.stringify(logSpy.mock.calls)).not.toContain('secret-reset-token-deferred');
  });
});
