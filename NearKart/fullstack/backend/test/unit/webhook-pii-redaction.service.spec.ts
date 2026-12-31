import type { ConfigService } from '@nestjs/config';
import type { ValidatedEnv } from '../../src/config/env.validation';
import {
  redactStripePayloadPii,
  WebhookPiiRedactionService,
} from '../../src/modules/payments/webhook-pii-redaction.service';
import type { PrismaService } from '../../src/prisma/prisma.service';

function makeConfig(days = 90): ConfigService<ValidatedEnv, true> {
  return {
    get: (k: keyof ValidatedEnv) =>
      k === 'WEBHOOK_PAYLOAD_RETENTION_DAYS' ? days : undefined,
  } as unknown as ConfigService<ValidatedEnv, true>;
}

describe('WebhookPiiRedactionService', () => {
  it('recursively redacts PII keys while preserving audit metadata and structural IDs', () => {
    const original = {
      id: 'evt_test_123',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_test_1',
          amount_total: 9500,
          currency: 'usd',
          payment_status: 'paid',
          customer_email: 'alice@example.com',
          customer_details: {
            email: 'alice@example.com',
            name: 'Alice Smith',
            phone: '+15125550123',
            address: {
              line1: '100 Congress Ave',
              city: 'Austin',
              state: 'TX',
              postal_code: '78701',
            },
          },
          metadata: {
            bookingId: 'bkg-123',
            refundId: 'ref-456',
          },
          nullEmail: null,
          receipt_email: null,
        },
      },
    };

    const redacted = redactStripePayloadPii(original) as Record<string, unknown>;
    const obj = (redacted.data as Record<string, unknown>).object as Record<string, unknown>;

    expect(redacted.id).toBe('evt_test_123');
    expect(redacted.type).toBe('checkout.session.completed');
    expect(obj.id).toBe('cs_test_1');
    expect(obj.amount_total).toBe(9500);
    expect(obj.currency).toBe('usd');
    expect(obj.metadata).toEqual({ bookingId: 'bkg-123', refundId: 'ref-456' });
    expect(obj.customer_email).toBe('[REDACTED]');
    expect(obj.customer_details).toBe('[REDACTED]');
    expect(obj.receipt_email).toBeNull();
    expect(JSON.stringify(redacted)).not.toContain('alice@example.com');
    expect(JSON.stringify(redacted)).not.toContain('Congress Ave');
    expect(JSON.stringify(redacted)).not.toContain('+15125550123');
  });

  it('redacts eligible rows older than 90 days in batches, preserves rows, and stays idempotent', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
      stripeWebhookEvent: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([
            { id: 'w1', payload: { id: 'evt_1', customer_email: 'a@example.com' } },
            { id: 'w2', payload: { id: 'evt_2', billing_details: { name: 'Bob' } } },
          ]),
      },
    };
    const prisma = {
      $transaction: jest.fn(async (cb: (c: typeof tx) => Promise<unknown>) => cb(tx)),
      stripeWebhookEvent: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };

    const service = new WebhookPiiRedactionService(
      prisma as unknown as PrismaService,
      makeConfig(90),
    );
    const now = new Date('2027-06-01T08:00:00.000Z');
    const res = await service.redactExpiredWebhookPii(now);

    expect(res).toEqual({
      redactedCount: 2,
      failedCount: 0,
      batchesProcessed: 1,
      retentionDays: 90,
      skippedLocked: false,
    });
    expect(tx.stripeWebhookEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          createdAt: { lt: new Date(now.getTime() - 90 * 86_400_000) },
          redactedAt: null,
        },
        take: 50,
      }),
    );
    expect(prisma.stripeWebhookEvent.updateMany).toHaveBeenCalledTimes(2);
    expect(prisma.stripeWebhookEvent.updateMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: { id: 'w1', redactedAt: null },
        data: expect.objectContaining({
          payload: { id: 'evt_1', customer_email: '[REDACTED]' },
        }),
      }),
    );
  });

  it('continues processing remaining rows when a single row fails (partial failure resilience)', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
      stripeWebhookEvent: {
        findMany: jest.fn().mockResolvedValueOnce([
          { id: 'w-bad', payload: { id: 'evt_bad', customer_email: 'bad@example.com' } },
          { id: 'w-ok', payload: { id: 'evt_ok', customer_email: 'ok@example.com' } },
        ]),
      },
    };
    const prisma = {
      $transaction: jest.fn(async (cb: (c: typeof tx) => Promise<unknown>) => cb(tx)),
      stripeWebhookEvent: {
        updateMany: jest
          .fn()
          .mockRejectedValueOnce(new Error('transient_db_err'))
          .mockResolvedValueOnce({ count: 1 }),
      },
    };

    const service = new WebhookPiiRedactionService(
      prisma as unknown as PrismaService,
      makeConfig(90),
    );
    const res = await service.redactExpiredWebhookPii();

    expect(res.redactedCount).toBe(1);
    expect(res.failedCount).toBe(1);
    expect(prisma.stripeWebhookEvent.updateMany).toHaveBeenCalledTimes(2);
  });

  it('skips cleanly when another instance holds the advisory lock', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ locked: false }]),
      stripeWebhookEvent: { findMany: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn(async (cb: (c: typeof tx) => Promise<unknown>) => cb(tx)),
    };

    const service = new WebhookPiiRedactionService(
      prisma as unknown as PrismaService,
      makeConfig(90),
    );
    const res = await service.redactExpiredWebhookPii();

    expect(res.skippedLocked).toBe(true);
    expect(res.redactedCount).toBe(0);
    expect(tx.stripeWebhookEvent.findMany).not.toHaveBeenCalled();
  });
});
