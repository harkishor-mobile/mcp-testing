import { Logger } from '@nestjs/common';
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
      addressLine1: '100 Congress Ave',
      city: 'Austin',
      state: 'TX',
      postalCode: '78701',
      owner: { id: 'owner-1', email: 'o@example.com', firstName: 'Olivia' },
    },
    service: { imageUrl: 'https://res.cloudinary.com/demo/facial.jpg' },
    serviceDurationMinutesSnapshot: 60,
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
    retrieveCheckoutSession: jest.fn(),
    sanitizeErrorMessage: jest.fn().mockReturnValue('stripe_err'),
  };

  const notifications = {
    sendBookingConfirmed: jest.fn().mockResolvedValue(undefined),
    sendBookingExpired: jest.fn().mockResolvedValue(undefined),
    sendPaymentFailed: jest.fn().mockResolvedValue(undefined),
    sendLatePaymentRefund: jest.fn().mockResolvedValue(undefined),
    sendRefundProcessed: jest.fn().mockResolvedValue(undefined),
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
    expect(notifications.sendBookingConfirmed).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceEventId: 'payment:pay-1:succeeded',
        customerContext: expect.objectContaining({
          currency: 'USD',
          paymentStatusLabel: 'Paid',
          transactionReference: 'pi_test_1',
          durationLabel: '60 minutes',
          businessLocation: '100 Congress Ave, Austin, TX 78701',
        }),
      }),
    );
  });

  describe('reconcileCheckoutSession (webhook late or missing)', () => {
    const paidSession = {
      id: 'cs_test_1',
      livemode: false,
      payment_status: 'paid',
      amount_total: 9500,
      currency: 'usd',
      payment_intent: 'pi_test_1',
      metadata: { bookingId: 'bkg-1' },
    };

    it('confirms a booking that Stripe reports as paid and sends the same emails', async () => {
      const { service, tx, stripe, notifications } = buildWebhookService();
      stripe.retrieveCheckoutSession.mockResolvedValue(paidSession);

      await expect(service.reconcileCheckoutSession('cs_test_1')).resolves.toBe(true);

      expect(tx.$executeRaw).toHaveBeenCalled();
      expect(tx.booking.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { status: BookingStatus.CONFIRMED, expiresAt: null } }),
      );
      expect(notifications.sendBookingConfirmed).toHaveBeenCalledWith(
        expect.objectContaining({ sourceEventId: 'payment:pay-1:succeeded' }),
      );
    });

    it('does nothing when the webhook confirmed the booking first', async () => {
      const { service, tx, stripe, notifications } = buildWebhookService(BookingStatus.CONFIRMED);
      stripe.retrieveCheckoutSession.mockResolvedValue(paidSession);

      await service.reconcileCheckoutSession('cs_test_1');

      expect(tx.booking.update).not.toHaveBeenCalled();
      expect(notifications.sendBookingConfirmed).not.toHaveBeenCalled();
    });

    it.each([
      ['unpaid', { payment_status: 'unpaid' }],
      ['live mode', { livemode: true }],
      ['wrong amount', { amount_total: 100 }],
      ['wrong currency', { currency: 'eur' }],
    ])('never confirms a session that is %s', async (_label, overrides) => {
      const { service, tx, stripe, notifications } = buildWebhookService();
      stripe.retrieveCheckoutSession.mockResolvedValue({ ...paidSession, ...overrides });

      await expect(service.reconcileCheckoutSession('cs_test_1')).resolves.toBe(false);

      expect(tx.booking.update).not.toHaveBeenCalled();
      expect(notifications.sendBookingConfirmed).not.toHaveBeenCalled();
    });

    it('asks Stripe once for reads that arrive together, and survives a Stripe outage', async () => {
      const { service, stripe } = buildWebhookService();
      stripe.retrieveCheckoutSession.mockRejectedValue(new Error('offline'));

      await expect(
        Promise.all([1, 2, 3].map(() => service.reconcileCheckoutSession('cs_test_1'))),
      ).resolves.toEqual([false, false, false]);
      expect(stripe.retrieveCheckoutSession).toHaveBeenCalledTimes(1);
    });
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

  it('reports refundQueuedForRetry=true when late-payment Stripe refund call fails', async () => {
    const { service, stripe, notifications } = buildWebhookService(BookingStatus.EXPIRED);
    stripe.createRefund.mockRejectedValueOnce(new Error('network timeout'));

    const result = await service.handleVerifiedEvent(
      makeCheckoutEvent('checkout.session.completed'),
    );
    expect(result.outcome).toBe('processed');
    expect(notifications.sendLatePaymentRefund).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceEventId: 'refund:ref-late-1:initiated',
        context: expect.objectContaining({
          refundQueuedForRetry: true,
          currency: 'USD',
        }),
      }),
    );
  });

  it('uses shared deterministic sourceEventId across async_payment_failed and payment_intent.payment_failed without raw errors', async () => {
    const { service, notifications } = buildWebhookService(BookingStatus.PENDING_PAYMENT);
    await service.handleVerifiedEvent(
      makeCheckoutEvent('checkout.session.async_payment_failed', {
        id: 'cs_fail_1',
        payment_intent: 'pi_fail_1',
      }),
    );
    await service.handleVerifiedEvent({
      id: 'evt_pi_fail_2',
      livemode: false,
      type: 'payment_intent.payment_failed',
      data: {
        object: {
          id: 'pi_fail_1',
          metadata: { bookingId: 'bkg-1' },
          last_payment_error: { message: 'Sensitive issuer text' },
        },
      },
    } as unknown as Stripe.Event);

    expect(notifications.sendPaymentFailed).toHaveBeenCalledTimes(2);
    const firstKey = notifications.sendPaymentFailed.mock.calls[0][0].sourceEventId;
    const secondKey = notifications.sendPaymentFailed.mock.calls[1][0].sourceEventId;
    expect(firstKey).toBe('payment:pay-1:failed:pi_fail_1');
    expect(secondKey).toBe('payment:pay-1:failed:pi_fail_1');
    expect(JSON.stringify(notifications.sendPaymentFailed.mock.calls)).not.toContain(
      'Sensitive issuer text',
    );
  });

  it('emits structured operational alert without emailing customer or owner on refund.failed', async () => {
    const errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const { service, tx, notifications } = buildWebhookService();
    tx.refund.findFirst.mockResolvedValueOnce({
      id: 'ref-fail-1',
      paymentId: 'pay-1',
      stripeRefundId: 're_fail_1',
      amountCents: 9500,
      currency: 'USD',
      reason: 'CUSTOMER_CANCEL',
      status: RefundStatus.PENDING,
      succeededAt: null,
      payment: {
        bookingId: 'bkg-1',
        amountCents: 9500,
        stripeChargeId: 'ch_1',
        refundedAt: null,
        status: PaymentStatus.REFUND_PENDING,
        booking: makeBookingRecord(BookingStatus.CANCELLED_BY_CUSTOMER),
      },
    });
    tx.refund.aggregate.mockResolvedValueOnce({ _sum: { amountCents: 0 } });

    const res = await service.handleVerifiedEvent({
      id: 'evt_refund_fail',
      livemode: false,
      type: 'refund.failed',
      data: {
        object: {
          id: 're_fail_1',
          status: 'failed',
          failure_reason: 'expired_or_canceled_card',
          metadata: { refundId: 'ref-fail-1' },
        },
      },
    } as unknown as Stripe.Event);

    expect(res.outcome).toBe('processed');
    expect(notifications.sendRefundProcessed).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('refund_failed_operational_alert'),
    );
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('c@example.com');
  });

  it('reconciles charge.refunded via metadata.refundId fallback and sends REFUND_PROCESSED strictly once on transition', async () => {
    const { service, tx, notifications } = buildWebhookService();
    tx.refund.findFirst.mockResolvedValueOnce({
      id: 'ref-early-1',
      paymentId: 'pay-1',
      stripeRefundId: null,
      amountCents: 9500,
      currency: 'USD',
      reason: 'CUSTOMER_CANCEL',
      status: RefundStatus.PENDING,
      succeededAt: null,
      payment: {
        bookingId: 'bkg-1',
        amountCents: 9500,
        stripeChargeId: null,
        refundedAt: null,
        status: PaymentStatus.REFUND_PENDING,
        booking: makeBookingRecord(BookingStatus.CANCELLED_BY_CUSTOMER),
      },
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
    expect(notifications.sendRefundProcessed).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceEventId: 'refund:ref-early-1:succeeded',
        email: 'c@example.com',
        context: expect.objectContaining({
          currency: 'USD',
          refundStatusLabel: 'Refunded',
          refundReference: 're_test_early',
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
