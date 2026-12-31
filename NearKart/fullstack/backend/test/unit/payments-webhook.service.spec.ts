import {
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import {
  BookingStatus,
  PaymentStatus,
  RefundStatus,
  WebhookProcessingStatus,
} from '@prisma/client';
import type Stripe from 'stripe';
import type { ValidatedEnv } from '../../src/config/env.validation';
import type { NotificationsService } from '../../src/modules/notifications/notifications.service';
import { PaymentsWebhookService } from '../../src/modules/payments/payments-webhook.service';
import { PricingService } from '../../src/modules/payments/pricing.service';
import type { StripeService } from '../../src/modules/payments/stripe.service';
import type { PrismaService } from '../../src/prisma/prisma.service';

function makeBookingRecord(status: BookingStatus = BookingStatus.PENDING_PAYMENT) {
  return {
    id: 'bkg-1',
    bookingNumber: 'NK-000001',
    businessId: 'biz-1',
    serviceNameSnapshot: 'Glow Facial',
    startAt: new Date('2027-01-15T15:00:00.000Z'),
    timezone: 'America/Chicago',
    totalCents: 9500,
    currency: 'USD',
    status,
    customer: { id: 'cust-1', email: 'c@example.com', firstName: 'Clara' },
    business: {
      id: 'biz-1',
      name: 'Glow Studio',
      owner: { id: 'owner-1', email: 'o@example.com', firstName: 'Olivia' },
    },
    payment: {
      id: 'pay-1',
      bookingId: 'bkg-1',
      amountCents: 9500,
      currency: 'USD',
      status: PaymentStatus.PENDING,
      stripeCheckoutSessionId: 'cs_test_1',
      stripePaymentIntentId: 'pi_test_1',
      stripeChargeId: null,
      refundedAt: null,
      anomalyFlag: false,
    },
  };
}

function buildWebhookService(bookingStatus: BookingStatus = BookingStatus.PENDING_PAYMENT) {
  const bkg = makeBookingRecord(bookingStatus);
  const paymentRecord = {
    ...bkg.payment,
    booking: bkg,
  };

  const tx = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    stripeWebhookEvent: {
      update: jest.fn().mockResolvedValue({}),
    },
    payment: {
      findFirst: jest.fn().mockResolvedValue(paymentRecord),
      update: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    booking: {
      findUnique: jest.fn().mockResolvedValue(bkg),
      update: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    refund: {
      findUnique: jest.fn().mockResolvedValue(null),
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({
        id: 'ref-late-1',
        amountCents: 9500,
        currency: 'USD',
        status: RefundStatus.PENDING,
        stripeRefundId: null,
      }),
      update: jest.fn().mockResolvedValue({}),
      aggregate: jest.fn().mockResolvedValue({ _sum: { amountCents: 9500 } }),
    },
  };

  const prisma = {
    $transaction: jest.fn(async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx)),
    stripeWebhookEvent: {
      create: jest.fn().mockResolvedValue({}),
      findUnique: jest.fn().mockResolvedValue(null),
      update: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    payment: {
      update: jest.fn().mockResolvedValue({}),
    },
    refund: {
      update: jest.fn().mockResolvedValue({}),
    },
  };

  const stripe = {
    isLiveMode: jest.fn().mockReturnValue(false),
    createRefund: jest.fn().mockResolvedValue({ refundId: 're_late_1', status: 'succeeded' }),
    sanitizeErrorMessage: jest.fn().mockReturnValue('stripe_err'),
  };

  const notifications = {
    sendBookingConfirmed: jest.fn().mockResolvedValue(undefined),
    sendBookingExpired: jest.fn().mockResolvedValue(undefined),
    sendPaymentFailed: jest.fn().mockResolvedValue(undefined),
    sendLatePaymentRefund: jest.fn().mockResolvedValue(undefined),
  };

  const pricing = new PricingService({
    get: (k: keyof ValidatedEnv) => (k === 'DEFAULT_CURRENCY' ? 'USD' : undefined),
  } as unknown as ConfigService<ValidatedEnv, true>);

  const service = new PaymentsWebhookService(
    prisma as unknown as PrismaService,
    stripe as unknown as StripeService,
    pricing,
    notifications as unknown as NotificationsService,
  );

  return { service, prisma, tx, stripe, notifications };
}

function makeCheckoutEvent(
  type: string,
  overrides: Record<string, unknown> = {},
): Stripe.Event {
  return {
    id: 'evt_test_1',
    object: 'event',
    api_version: '2026-01-01',
    created: Math.floor(Date.now() / 1000),
    livemode: false,
    pending_webhooks: 1,
    request: null,
    type,
    data: {
      object: {
        id: 'cs_test_1',
        payment_status: 'paid',
        amount_total: 9500,
        currency: 'usd',
        payment_intent: 'pi_test_1',
        metadata: { bookingId: 'bkg-1' },
        ...overrides,
      },
    },
  } as unknown as Stripe.Event;
}

describe('PaymentsWebhookService', () => {
  it('returns duplicate no-op for already PROCESSED webhook event', async () => {
    const { service, prisma, tx } = buildWebhookService();
    prisma.stripeWebhookEvent.create.mockRejectedValueOnce({ code: 'P2002' });
    prisma.stripeWebhookEvent.findUnique.mockResolvedValueOnce({
      processingStatus: WebhookProcessingStatus.PROCESSED,
      updatedAt: new Date(),
    });

    const result = await service.handleVerifiedEvent(
      makeCheckoutEvent('checkout.session.completed'),
    );

    expect(result.outcome).toBe('duplicate');
    expect(tx.booking.update).not.toHaveBeenCalled();
  });

  it('returns 503 when an identical webhook event is currently RECEIVED (non-stale)', async () => {
    const { service, prisma } = buildWebhookService();
    prisma.stripeWebhookEvent.create.mockRejectedValueOnce({ code: 'P2002' });
    prisma.stripeWebhookEvent.findUnique.mockResolvedValueOnce({
      processingStatus: WebhookProcessingStatus.RECEIVED,
      updatedAt: new Date(),
    });

    await expect(
      service.handleVerifiedEvent(makeCheckoutEvent('checkout.session.completed')),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it('confirms PENDING_PAYMENT booking on checkout.session.completed and sends emails', async () => {
    const { service, tx, notifications } = buildWebhookService(BookingStatus.PENDING_PAYMENT);
    const result = await service.handleVerifiedEvent(
      makeCheckoutEvent('checkout.session.completed'),
    );

    expect(result.outcome).toBe('processed');
    expect(tx.booking.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: BookingStatus.CONFIRMED, expiresAt: null },
      }),
    );
    expect(notifications.sendBookingConfirmed).toHaveBeenCalledTimes(1);
  });

  it('flags anomalyFlag outside rollback and persists FAILED on amount_total mismatch', async () => {
    const { service, prisma, tx } = buildWebhookService(BookingStatus.PENDING_PAYMENT);
    const event = makeCheckoutEvent('checkout.session.completed', { amount_total: 100 });

    await expect(service.handleVerifiedEvent(event)).rejects.toThrow(
      InternalServerErrorException,
    );
    expect(prisma.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { anomalyFlag: true } }),
    );
    expect(prisma.stripeWebhookEvent.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ processingStatus: WebhookProcessingStatus.FAILED }),
      }),
    );
    expect(tx.booking.update).not.toHaveBeenCalled();
  });

  it('triggers automatic full refund on late payment after EXPIRED (ADR-10)', async () => {
    const { service, tx, stripe, notifications } = buildWebhookService(BookingStatus.EXPIRED);
    const result = await service.handleVerifiedEvent(
      makeCheckoutEvent('checkout.session.completed'),
    );

    expect(result.outcome).toBe('processed');
    expect(tx.booking.update).not.toHaveBeenCalled();
    expect(tx.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ anomalyFlag: true, status: PaymentStatus.SUCCEEDED }),
      }),
    );
    expect(stripe.createRefund).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentIntentId: 'pi_test_1',
        amountCents: 9500,
        reason: 'LATE_PAYMENT_CONFLICT',
      }),
    );
    expect(notifications.sendLatePaymentRefund).toHaveBeenCalledTimes(1);
  });

  it('ignores payment_intent.succeeded to avoid dual-event confirmation races', async () => {
    const { service, tx } = buildWebhookService();
    const result = await service.handleVerifiedEvent(
      makeCheckoutEvent('payment_intent.succeeded'),
    );
    expect(result.outcome).toBe('ignored');
    expect(tx.booking.update).not.toHaveBeenCalled();
  });

  it('reconciles charge.refunded via metadata.refundId fallback when stripeRefundId is null', async () => {
    const { service, tx } = buildWebhookService();
    tx.refund.findFirst.mockResolvedValueOnce({
      id: 'ref-early-1',
      paymentId: 'pay-1',
      stripeRefundId: null,
      status: RefundStatus.PENDING,
      succeededAt: null,
      payment: { amountCents: 9500, stripeChargeId: null, refundedAt: null, status: PaymentStatus.REFUND_PENDING },
    });

    const chargeEvent = {
      id: 'evt_refund_1',
      livemode: false,
      type: 'charge.refunded',
      data: {
        object: {
          id: 'ch_test_1',
          refunds: {
            data: [
              {
                id: 're_test_early',
                status: 'succeeded',
                metadata: { refundId: 'ref-early-1' },
              },
            ],
          },
        },
      },
    } as unknown as Stripe.Event;

    const result = await service.handleVerifiedEvent(chargeEvent);
    expect(result.outcome).toBe('processed');
    expect(tx.refund.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          stripeRefundId: 're_test_early',
          status: RefundStatus.SUCCEEDED,
        }),
      }),
    );
    expect(tx.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          refundedAmountCents: 9500,
          status: PaymentStatus.REFUNDED,
        }),
      }),
    );
  });

  it('blocks live Stripe events even if passed directly to service', async () => {
    const { service } = buildWebhookService();
    const liveEvent = {
      ...makeCheckoutEvent('checkout.session.completed'),
      livemode: true,
    };
    await expect(service.handleVerifiedEvent(liveEvent)).rejects.toThrow(
      ServiceUnavailableException,
    );
  });
});
