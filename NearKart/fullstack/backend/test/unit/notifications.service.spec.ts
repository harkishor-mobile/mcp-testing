import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { NotificationStatus } from '@prisma/client';
import type { ValidatedEnv } from '../../src/config/env.validation';
import { NotificationsService } from '../../src/modules/notifications/notifications.service';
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
}

function makeConfig(apiKey = 're_test_valid_key_12345'): ConfigService<ValidatedEnv, true> {
  const values: Record<string, unknown> = {
    RESEND_API_KEY: apiKey,
    RESEND_FROM_EMAIL: 'NearKart <no-reply@example.com>',
    FRONTEND_URL: 'http://localhost:3000',
    NODE_ENV: 'test',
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

describe('NotificationsService (Resend)', () => {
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

  it('deduplicates identical sourceEventId and sends distinct PAYMENT_FAILED events separately', async () => {
    const rows: LogRow[] = [];
    const service = new NotificationsService(makeConfig(), makePrisma(rows));
    const sendSpy = jest
      .fn()
      .mockResolvedValueOnce({ data: { id: 'msg-1' }, error: null })
      .mockResolvedValueOnce({ data: { id: 'msg-2' }, error: null });
    (service as unknown as { resend: { emails: { send: typeof sendSpy } } }).resend = {
      emails: { send: sendSpy },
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

    expect(first.outcome).toBe('sent');
    expect(duplicate.outcome).toBe('skipped_duplicate');
    expect(secondAttempt.outcome).toBe('sent');
    expect(sendSpy).toHaveBeenCalledTimes(2);
    expect(rows).toHaveLength(2);
  });

  it('logs FAILED without throwing on provider error or missing config and never logs OTPs/tokens', async () => {
    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const rows: LogRow[] = [];
    const unconfigured = new NotificationsService(
      makeConfig('re_replace_with_resend_api_key'),
      makePrisma(rows),
    );

    const res = await unconfigured.sendEmailVerificationOtp({
      userId: 'u-1',
      email: 'alice@example.com',
      firstName: 'Alice',
      otp: '987654',
      tokenId: 'tok-1',
    });
    expect(res.outcome).toBe('failed');
    expect(rows[0].status).toBe(NotificationStatus.FAILED);
    expect(JSON.stringify(warnSpy.mock.calls)).not.toContain('987654');

    const configured = new NotificationsService(makeConfig(), makePrisma(rows));
    (configured as unknown as { resend: { emails: { send: jest.Mock } } }).resend = {
      emails: { send: jest.fn().mockRejectedValue(new Error('network error')) },
    };
    const resetRes = await configured.sendPasswordResetLink({
      userId: 'u-1',
      email: 'alice@example.com',
      firstName: 'Alice',
      rawToken: 'super-secret-reset-token-123456',
      tokenId: 'tok-2',
    });
    expect(resetRes.outcome).toBe('failed');
    expect(JSON.stringify(warnSpy.mock.calls)).not.toContain('super-secret-reset-token-123456');
  });

  it('records an actionable rejection reason without the raw provider message', async () => {
    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const rows: (LogRow & { errorMessage?: string | null })[] = [];
    const service = new NotificationsService(makeConfig(), makePrisma(rows));
    const send = jest.fn().mockResolvedValue({
      data: null,
      error: { name: 'validation_error', statusCode: 401, message: 'raw owner@private.test' },
    });
    (service as unknown as { resend: { emails: { send: jest.Mock } } }).resend = {
      emails: { send },
    };

    const result = await service.sendWelcomeEmail({
      userId: 'u-1',
      email: 'alice@example.com',
      firstName: 'Alice',
    });

    expect(result.outcome).toBe('failed');
    expect(rows[0].errorMessage).toContain('RESEND_API_KEY');
    expect(JSON.stringify([rows, warnSpy.mock.calls])).not.toContain('owner@private.test');
  });
});
