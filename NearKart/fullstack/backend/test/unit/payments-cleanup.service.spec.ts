import type { ConfigService } from '@nestjs/config';
import { BookingStatus, PaymentStatus, RefundReason, RefundStatus } from '@prisma/client';
import type { ValidatedEnv } from '../../src/config/env.validation';
import type { NotificationsService } from '../../src/modules/notifications/notifications.service';
import { PaymentsCleanupService } from '../../src/modules/payments/payments-cleanup.service';
import { PricingService } from '../../src/modules/payments/pricing.service';
import type { PaymentsWebhookService } from '../../src/modules/payments/payments-webhook.service';
import type { StripeService } from '../../src/modules/payments/stripe.service';
import type { PrismaService } from '../../src/prisma/prisma.service';

describe('PaymentsCleanupService', () => {
  const pricing = new PricingService({
    get: (k: keyof ValidatedEnv) => (k === 'DEFAULT_CURRENCY' ? 'USD' : undefined),
  } as unknown as ConfigService<ValidatedEnv, true>);

  it('skips paid sessions and expires open stale holds cleanly', async () => {
    const tx = {
      booking: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      payment: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    };
    const prisma = {
      $transaction: jest.fn(async (cb: (c: typeof tx) => Promise<unknown>) => cb(tx)),
      booking: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'bkg-paid',
            bookingNumber: 'NK-1',
            serviceNameSnapshot: 'Facial',
            startAt: new Date(),
            timezone: 'America/Chicago',
            totalCents: 9500,
            customer: { id: 'c1', email: 'c@example.com', firstName: 'A' },
            business: { name: 'Studio' },
            payment: { stripeCheckoutSessionId: 'cs_paid' },
          },
          {
            id: 'bkg-open',
            bookingNumber: 'NK-2',
            serviceNameSnapshot: 'Facial',
            startAt: new Date(),
            timezone: 'America/Chicago',
            totalCents: 9500,
            customer: { id: 'c2', email: 'c2@example.com', firstName: 'B' },
            business: { name: 'Studio' },
            payment: { stripeCheckoutSessionId: 'cs_open' },
          },
        ]),
      },
    };
    const stripe = {
      retrieveCheckoutSession: jest
        .fn()
        .mockResolvedValueOnce({ payment_status: 'paid', status: 'complete' })
        .mockResolvedValueOnce({ payment_status: 'unpaid', status: 'open' }),
      expireCheckoutSession: jest.fn().mockResolvedValue({ outcome: 'expired' }),
      sanitizeErrorMessage: jest.fn().mockReturnValue('err'),
    };
    const notifications = {
      sendBookingExpired: jest.fn().mockResolvedValue(undefined),
    };

    const webhookService = { reconcileCheckoutSession: jest.fn().mockResolvedValue(true) };

    const service = new PaymentsCleanupService(
      prisma as unknown as PrismaService,
      stripe as unknown as StripeService,
      pricing,
      notifications as unknown as NotificationsService,
      undefined,
      webhookService as unknown as PaymentsWebhookService,
    );

    const res = await service.expireStaleHolds();
    expect(res).toEqual({ expiredCount: 1, skippedPaidCount: 1 });
    expect(webhookService.reconcileCheckoutSession).toHaveBeenCalledWith('cs_paid');
    expect(stripe.expireCheckoutSession).toHaveBeenCalledWith('cs_open');
    expect(tx.payment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          bookingId: 'bkg-open',
          status: { in: [PaymentStatus.PENDING, PaymentStatus.FAILED] },
        },
        data: { status: PaymentStatus.EXPIRED },
      }),
    );
    expect(notifications.sendBookingExpired).toHaveBeenCalledTimes(1);
  });

  it('auto-completes only CONFIRMED bookings >= 48h post-endAt under advisory lock', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
      booking: { updateMany: jest.fn().mockResolvedValue({ count: 3 }) },
    };
    const prisma = {
      $transaction: jest.fn(async (cb: (c: typeof tx) => Promise<unknown>) => cb(tx)),
    };
    const service = new PaymentsCleanupService(
      prisma as unknown as PrismaService,
      {} as StripeService,
      pricing,
      {} as NotificationsService,
    );

    const res = await service.autoCompleteBookings();
    expect(res.completedCount).toBe(3);
    expect(tx.booking.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: BookingStatus.CONFIRMED }),
        data: expect.objectContaining({
          status: BookingStatus.COMPLETED,
          autoCompleted: true,
        }),
      }),
    );
  });

  it('skips auto-complete safely when advisory lock is held by another instance', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ locked: false }]),
      booking: { updateMany: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn(async (cb: (c: typeof tx) => Promise<unknown>) => cb(tx)),
    };
    const service = new PaymentsCleanupService(
      prisma as unknown as PrismaService,
      {} as StripeService,
      pricing,
      {} as NotificationsService,
    );

    const res = await service.autoCompleteBookings();
    expect(res.completedCount).toBe(0);
    expect(tx.booking.updateMany).not.toHaveBeenCalled();
  });

  it('reconciles pending refund > 20h old via listRefundsForPaymentIntent without creating duplicates', async () => {
    const prisma = {
      refund: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'ref-old-1',
            idempotencyKey: 'refund-b1',
            amountCents: 9500,
            currency: 'USD',
            reason: RefundReason.CUSTOMER_CANCEL,
            createdAt: new Date(Date.now() - 22 * 3_600_000),
            payment: {
              bookingId: 'b1',
              amountCents: 9500,
              stripePaymentIntentId: 'pi_test_1',
              booking: {
                id: 'b1',
                bookingNumber: 'NK-2027-0001',
                serviceNameSnapshot: 'Glow Facial',
                startAt: new Date('2027-01-20T16:00:00.000Z'),
                timezone: 'America/Chicago',
                customer: { id: 'cust-1', email: 'maya@example.com', firstName: 'Maya' },
                business: { name: 'Sage Spa' },
              },
            },
          },
        ]),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    const stripe = {
      listRefundsForPaymentIntent: jest.fn().mockResolvedValue([
        { id: 're_existing', status: 'succeeded', metadata: { refundId: 'ref-old-1' } },
      ]),
      createRefund: jest.fn(),
      sanitizeErrorMessage: jest.fn().mockReturnValue('err'),
    };
    const notifications = {
      sendRefundProcessed: jest.fn().mockResolvedValue({ outcome: 'sent' }),
    };

    const service = new PaymentsCleanupService(
      prisma as unknown as PrismaService,
      stripe as unknown as StripeService,
      pricing,
      notifications as unknown as NotificationsService,
    );

    const res = await service.retryPendingRefunds();
    expect(res).toEqual({ retriedCount: 0, reconciledCount: 1 });
    expect(stripe.createRefund).not.toHaveBeenCalled();
    expect(prisma.refund.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          stripeRefundId: 're_existing',
          status: RefundStatus.SUCCEEDED,
        }),
      }),
    );
    expect(notifications.sendRefundProcessed).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceEventId: 'refund:ref-old-1:succeeded',
        email: 'maya@example.com',
        context: expect.objectContaining({
          currency: 'USD',
          refundStatusLabel: 'Refunded',
          refundReference: 're_existing',
        }),
      }),
    );
  });
});
