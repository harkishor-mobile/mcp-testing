import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { BookingStatus, BusinessStatus, PaymentStatus } from '@prisma/client';
import type { ValidatedEnv } from '../../src/config/env.validation';
import { BookingsService } from '../../src/modules/bookings/bookings.service';
import type { NotificationsService } from '../../src/modules/notifications/notifications.service';
import { PricingService } from '../../src/modules/payments/pricing.service';
import type { StripeService } from '../../src/modules/payments/stripe.service';
import type { PrismaService } from '../../src/prisma/prisma.service';

function makeConfig(): ConfigService<ValidatedEnv, true> {
  return {
    get: (key: keyof ValidatedEnv) => {
      if (key === 'BOOKING_HOLD_MINUTES') return 30;
      if (key === 'DEFAULT_CURRENCY') return 'USD';
      return undefined;
    },
  } as unknown as ConfigService<ValidatedEnv, true>;
}

function futureUtcSlot(daysAhead = 5): string {
  const d = new Date(Date.now() + daysAhead * 86_400_000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Chicago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  // 10:00 AM CST in winter (16:00 UTC) / 11:00 AM CDT in summer; safe open slot between 09:00 and 17:00
  return `${y}-${m}-${day}T16:00:00.000Z`;
}

function makeMockBooking(overrides: Record<string, unknown> = {}) {
  const startAt = new Date(futureUtcSlot(5));
  const endAt = new Date(startAt.getTime() + 60 * 60_000);
  return {
    id: 'bkg-1',
    bookingNumber: 'NK-000001',
    customerId: 'cust-1',
    businessId: 'biz-1',
    serviceId: 'svc-1',
    serviceNameSnapshot: 'Classic Facial',
    serviceDurationMinutesSnapshot: 60,
    cancellationHoursSnapshot: 24,
    bufferMinutesSnapshot: 0,
    startAt,
    endAt,
    timezone: 'America/Chicago',
    subtotalCents: 9500,
    taxCents: 0,
    platformFeeCents: 0,
    totalCents: 9500,
    currency: 'USD',
    status: BookingStatus.PENDING_PAYMENT,
    customerNotes: null,
    cancellationReason: null,
    cancelledAt: null,
    cancelledByUserId: null,
    completedAt: null,
    noShowMarkedAt: null,
    autoCompleted: false,
    expiresAt: new Date(Date.now() + 25 * 60_000),
    createdAt: new Date(),
    updatedAt: new Date(),
    business: {
      id: 'biz-1',
      ownerId: 'owner-1',
      name: 'Glow Studio',
      slug: 'glow-studio',
      owner: { id: 'owner-1', email: 'owner@example.com', firstName: 'Olivia', isActive: true },
    },
    customer: { id: 'cust-1', email: 'cust@example.com', firstName: 'Clara' },
    payment: {
      id: 'pay-1',
      bookingId: 'bkg-1',
      status: PaymentStatus.PENDING,
      amountCents: 9500,
      refundedAmountCents: 0,
      currency: 'USD',
      stripeCheckoutSessionId: 'cs_test_1',
      stripeCheckoutUrl: 'https://checkout.stripe.com/c/pay/cs_test_1',
      stripePaymentIntentId: null,
      paidAt: null,
      refundedAt: null,
      failureReason: null,
      anomalyFlag: false,
      refunds: [],
    },
    ...overrides,
  };
}

function buildService() {
  const tx = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest.fn().mockResolvedValue([{ num: '1' }]),
    booking: {
      findUnique: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue(makeMockBooking({ payment: { ...makeMockBooking().payment, stripeCheckoutSessionId: null, stripeCheckoutUrl: null } })),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    businessHours: {
      findUnique: jest.fn().mockResolvedValue({
        dayOfWeek: 1,
        isClosed: false,
        openTime: '09:00',
        closeTime: '17:00',
      }),
    },
    businessBlockedTime: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    refund: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({
        id: 'ref-1',
        amountCents: 9500,
        currency: 'USD',
      }),
    },
    payment: {
      update: jest.fn().mockResolvedValue({}),
    },
  };

  const prisma = {
    $transaction: jest.fn(async (arg: unknown) => {
      if (typeof arg === 'function') {
        return (arg as (client: typeof tx) => Promise<unknown>)(tx);
      }
      return Promise.all(arg as Promise<unknown>[]);
    }),
    business: {
      findUnique: jest.fn().mockResolvedValue({
        id: 'biz-1',
        ownerId: 'owner-1',
        name: 'Glow Studio',
        slug: 'glow-studio',
        timezone: 'America/Chicago',
        status: BusinessStatus.ACTIVE,
        cancellationHours: 24,
        slotIntervalMinutes: 15,
        minLeadTimeMinutes: 60,
        bufferMinutes: 0,
        maxAdvanceDays: 90,
        owner: { id: 'owner-1', email: 'owner@example.com', firstName: 'Olivia', isActive: true },
      }),
    },
    service: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'svc-1',
        businessId: 'biz-1',
        name: 'Classic Facial',
        durationMinutes: 60,
        priceCents: 9500,
        isActive: true,
      }),
    },
    user: {
      findUnique: jest.fn().mockResolvedValue({
        id: 'cust-1',
        email: 'cust@example.com',
        firstName: 'Clara',
        isActive: true,
      }),
    },
    booking: {
      findUnique: jest.fn().mockResolvedValue(null),
      findUniqueOrThrow: jest.fn().mockResolvedValue(makeMockBooking()),
      findFirst: jest.fn().mockResolvedValue(null),
      update: jest.fn().mockResolvedValue(makeMockBooking()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    payment: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    refund: {
      update: jest.fn().mockResolvedValue({}),
    },
  };

  const stripe = {
    createCheckoutSession: jest.fn().mockResolvedValue({
      sessionId: 'cs_test_1',
      checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_test_1',
    }),
    expireCheckoutSession: jest.fn().mockResolvedValue({ outcome: 'expired' }),
    createRefund: jest.fn().mockResolvedValue({ refundId: 're_test_1', status: 'succeeded' }),
    sanitizeErrorMessage: jest.fn().mockReturnValue('stripe_error'),
  };

  const notifications = {
    sendBookingCancelled: jest.fn().mockResolvedValue(undefined),
  };

  const pricing = new PricingService(makeConfig());
  const service = new BookingsService(
    prisma as unknown as PrismaService,
    makeConfig(),
    pricing,
    stripe as unknown as StripeService,
    notifications as unknown as NotificationsService,
  );

  return { service, prisma, tx, stripe, notifications };
}

describe('BookingsService', () => {
  it('blocks business owner from booking their own business (403, ADR-12)', async () => {
    const { service } = buildService();
    await expect(
      service.createBooking('owner-1', {
        businessId: 'biz-1',
        serviceId: 'svc-1',
        startAt: futureUtcSlot(5),
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects booking on PAUSED business or inactive owner (409)', async () => {
    const { service, prisma } = buildService();
    prisma.business.findUnique.mockResolvedValueOnce({
      id: 'biz-1',
      ownerId: 'owner-1',
      status: BusinessStatus.PAUSED,
      owner: { isActive: true },
    });

    await expect(
      service.createBooking('cust-1', {
        businessId: 'biz-1',
        serviceId: 'svc-1',
        startAt: futureUtcSlot(5),
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('replays existing unexpired Checkout URL on duplicate Idempotency-Key (replayed=true)', async () => {
    const { service, prisma, stripe } = buildService();
    prisma.booking.findUnique.mockResolvedValueOnce(makeMockBooking());

    const result = await service.createBooking(
      'cust-1',
      { businessId: 'biz-1', serviceId: 'svc-1', startAt: futureUtcSlot(5) },
      'idem-123',
    );

    expect(result.replayed).toBe(true);
    expect(result.checkoutUrl).toBe('https://checkout.stripe.com/c/pay/cs_test_1');
    expect(stripe.createCheckoutSession).not.toHaveBeenCalled();
  });

  it('returns 409 CHECKOUT_IN_PROGRESS when Idempotency-Key hold has null checkout URL within 30s', async () => {
    const { service, prisma, stripe } = buildService();
    const inFlight = makeMockBooking({
      createdAt: new Date(Date.now() - 5_000),
      payment: { ...makeMockBooking().payment, stripeCheckoutUrl: null, stripeCheckoutSessionId: null },
    });
    prisma.booking.findUnique.mockResolvedValueOnce(inFlight);

    await expect(
      service.createBooking(
        'cust-1',
        { businessId: 'biz-1', serviceId: 'svc-1', startAt: futureUtcSlot(5) },
        'idem-inflight',
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'CHECKOUT_IN_PROGRESS' }),
    });
    expect(stripe.createCheckoutSession).not.toHaveBeenCalled();
  });

  it('creates booking hold using server-side pricing and returns Checkout URL', async () => {
    const { service, stripe } = buildService();
    const result = await service.createBooking(
      'cust-1',
      { businessId: 'biz-1', serviceId: 'svc-1', startAt: futureUtcSlot(5) },
      'idem-new',
    );

    expect(result.replayed).toBe(false);
    expect(result.checkoutUrl).toBe('https://checkout.stripe.com/c/pay/cs_test_1');
    expect(stripe.createCheckoutSession).toHaveBeenCalledWith(
      expect.objectContaining({
        amountCents: 9500,
        currency: 'USD',
      }),
    );
  });

  it('releases slot immediately (EXPIRED/FAILED) if Stripe Checkout creation fails', async () => {
    const { service, prisma, stripe } = buildService();
    stripe.createCheckoutSession.mockRejectedValueOnce(new Error('stripe_down'));

    await expect(
      service.createBooking('cust-1', {
        businessId: 'biz-1',
        serviceId: 'svc-1',
        startAt: futureUtcSlot(5),
      }),
    ).rejects.toThrow('stripe_down');

    expect(prisma.booking.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: BookingStatus.EXPIRED },
      }),
    );
    expect(prisma.payment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: PaymentStatus.FAILED }),
      }),
    );
  });

  it('returns 202 FINALIZING_AUTO_REFUND when cancel hits already-paid Stripe session race (NEW-1)', async () => {
    const { service, prisma, stripe } = buildService();
    prisma.booking.findUnique.mockResolvedValueOnce(makeMockBooking());
    stripe.expireCheckoutSession.mockResolvedValueOnce({ outcome: 'already_completed' });

    const outcome = await service.cancelByCustomer('bkg-1', 'cust-1', { reason: 'Changed mind' });
    expect(outcome.statusCode).toBe(202);
    expect(outcome.paymentStatus).toBe('FINALIZING_AUTO_REFUND');
  });

  it('blocks customer cancellation at or after booking startAt (400, ADR-08)', async () => {
    const { service, prisma } = buildService();
    prisma.booking.findUnique.mockResolvedValueOnce(
      makeMockBooking({
        status: BookingStatus.CONFIRMED,
        startAt: new Date(Date.now() - 60_000),
      }),
    );

    await expect(service.cancelByCustomer('bkg-1', 'cust-1', {})).rejects.toThrow(
      BadRequestException,
    );
  });

  it('issues 100% refund when owner cancels a CONFIRMED booking', async () => {
    const { service, prisma, stripe } = buildService();
    const confirmed = makeMockBooking({
      status: BookingStatus.CONFIRMED,
      startAt: new Date(Date.now() + 2 * 3_600_000),
      payment: {
        ...makeMockBooking().payment,
        status: PaymentStatus.SUCCEEDED,
        stripePaymentIntentId: 'pi_test_1',
      },
    });
    prisma.booking.findUnique.mockResolvedValueOnce(confirmed);

    const outcome = await service.cancelByOwner('bkg-1', 'owner-1', { reason: 'Emergency' });
    expect(outcome.statusCode).toBe(200);
    expect(stripe.createRefund).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentIntentId: 'pi_test_1',
        amountCents: 9500,
        reason: 'BUSINESS_CANCEL',
      }),
    );
  });

  it('enforces COMPLETED >= endAt and NO_SHOW >= startAt + 15m (ADR-09)', async () => {
    const { service, prisma } = buildService();
    prisma.booking.findUnique.mockResolvedValueOnce(
      makeMockBooking({
        status: BookingStatus.CONFIRMED,
        startAt: new Date(Date.now() + 60_000),
        endAt: new Date(Date.now() + 3_660_000),
      }),
    );
    await expect(service.markCompleted('bkg-1', 'owner-1')).rejects.toThrow(BadRequestException);

    prisma.booking.findUnique.mockResolvedValueOnce(
      makeMockBooking({
        status: BookingStatus.CONFIRMED,
        startAt: new Date(Date.now() - 5 * 60_000),
        endAt: new Date(Date.now() + 55 * 60_000),
      }),
    );
    await expect(service.markNoShow('bkg-1', 'owner-1')).rejects.toThrow(BadRequestException);
  });
});
