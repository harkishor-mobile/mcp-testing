import type { ConfigService } from '@nestjs/config';
import {
  BookingStatus,
  NotificationStatus,
  PaymentStatus,
  RefundReason,
  RefundStatus,
} from '@prisma/client';
import type { ValidatedEnv } from '../../src/config/env.validation';
import type { NotificationsService } from '../../src/modules/notifications/notifications.service';
import { NotificationRetryService } from '../../src/modules/payments/notification-retry.service';
import { PricingService } from '../../src/modules/payments/pricing.service';
import type { PrismaService } from '../../src/prisma/prisma.service';

function makeBooking(overrides: Record<string, unknown> = {}) {
  return {
    id: 'bkg-1',
    bookingNumber: 'NK-2027-000100',
    serviceNameSnapshot: 'Glow Facial',
    serviceDurationMinutesSnapshot: 60,
    startAt: new Date('2027-01-20T16:00:00.000Z'),
    timezone: 'America/Chicago',
    totalCents: 9500,
    currency: 'USD',
    status: BookingStatus.CONFIRMED,
    cancellationReason: null,
    service: { imageUrl: null },
    customer: { id: 'cust-1', email: 'maya@example.com', firstName: 'Maya' },
    business: {
      name: 'Sage Spa',
      addressLine1: '100 Congress Ave',
      city: 'Austin',
      state: 'TX',
      postalCode: '78701',
      owner: { id: 'owner-1', email: 'owner@example.com', firstName: 'Elena' },
    },
    payment: {
      id: 'pay-1',
      amountCents: 9500,
      refundedAmountCents: 9500,
      currency: 'USD',
      status: PaymentStatus.SUCCEEDED,
      paidAt: new Date('2027-01-10T16:00:00.000Z'),
      stripePaymentIntentId: 'pi_test_1',
      stripeCheckoutSessionId: 'cs_test_1',
      anomalyFlag: false,
      refunds: [
        {
          id: 'ref-1',
          stripeRefundId: 're_test_1',
          amountCents: 9500,
          currency: 'USD',
          reason: RefundReason.CUSTOMER_CANCEL,
          status: RefundStatus.SUCCEEDED,
        },
      ],
    },
    ...overrides,
  };
}

describe('NotificationRetryService (NK-18 DB-backed retries)', () => {
  const pricing = new PricingService({
    get: (k: keyof ValidatedEnv) => (k === 'DEFAULT_CURRENCY' ? 'USD' : undefined),
  } as unknown as ConfigService<ValidatedEnv, true>);

  it('skips completely when email delivery is disabled', async () => {
    const prisma = { notificationLog: { findMany: jest.fn() } };
    const notifications = { isEmailDeliveryEnabled: jest.fn().mockReturnValue(false) };
    const service = new NotificationRetryService(
      prisma as unknown as PrismaService,
      notifications as unknown as NotificationsService,
      pricing,
    );

    const res = await service.retryFailedEmails();
    expect(res).toEqual({ scannedCount: 0, retriedCount: 0, sentCount: 0, skippedCount: 0 });
    expect(prisma.notificationLog.findMany).not.toHaveBeenCalled();
  });

  it('retries eligible FAILED payment/refund emails using authoritative DB records', async () => {
    const rows = [
      {
        id: 'log-1',
        userId: 'cust-1',
        bookingId: 'bkg-1',
        recipient: 'maya@example.com',
        eventType: 'BOOKING_CONFIRMED_CUSTOMER',
        sourceEventId: 'payment:pay-1:succeeded',
        status: NotificationStatus.FAILED,
        attemptCount: 1,
        nextRetryAt: new Date(Date.now() - 60_000),
      },
      {
        id: 'log-2',
        userId: 'cust-1',
        bookingId: 'bkg-1',
        recipient: 'maya@example.com',
        eventType: 'REFUND_PROCESSED',
        sourceEventId: 'refund:ref-1:succeeded',
        status: NotificationStatus.FAILED,
        attemptCount: 2,
        nextRetryAt: new Date(Date.now() - 60_000),
      },
    ];

    const prisma = {
      notificationLog: {
        findMany: jest.fn().mockResolvedValue(rows),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        update: jest.fn().mockResolvedValue({}),
      },
      booking: {
        findUnique: jest.fn().mockResolvedValue(makeBooking()),
      },
    };
    const notifications = {
      isEmailDeliveryEnabled: jest.fn().mockReturnValue(true),
      buildBookingDetailsUrl: jest.fn((id: string) => `http://localhost:3000/dashboard/bookings/${id}`),
      getBrandOptions: jest.fn().mockReturnValue({ appUrl: 'http://localhost:3000' }),
      sendTemplate: jest.fn().mockResolvedValue({ outcome: 'sent', providerMessageId: '<ok>' }),
    };

    const service = new NotificationRetryService(
      prisma as unknown as PrismaService,
      notifications as unknown as NotificationsService,
      pricing,
    );

    const res = await service.retryFailedEmails();
    expect(res).toEqual({ scannedCount: 2, retriedCount: 2, sentCount: 2, skippedCount: 0 });
    expect(notifications.sendTemplate).toHaveBeenCalledTimes(2);
    expect(notifications.sendTemplate.mock.calls[0][0].template.eventType).toBe(
      'BOOKING_CONFIRMED_CUSTOMER',
    );
    expect(notifications.sendTemplate.mock.calls[1][0].template.eventType).toBe(
      'REFUND_PROCESSED',
    );
  });

  it('clears nextRetryAt and skips stale PAYMENT_FAILED when booking has already been paid', async () => {
    const prisma = {
      notificationLog: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'log-stale',
            userId: 'cust-1',
            bookingId: 'bkg-1',
            recipient: 'maya@example.com',
            eventType: 'PAYMENT_FAILED',
            sourceEventId: 'payment:pay-1:failed:pi_old',
            status: NotificationStatus.FAILED,
            attemptCount: 1,
            nextRetryAt: new Date(Date.now() - 60_000),
          },
        ]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        update: jest.fn().mockResolvedValue({}),
      },
      booking: {
        findUnique: jest.fn().mockResolvedValue(makeBooking()),
      },
    };
    const notifications = {
      isEmailDeliveryEnabled: jest.fn().mockReturnValue(true),
      buildBookingDetailsUrl: jest.fn((id: string) => `http://localhost:3000/dashboard/bookings/${id}`),
      getBrandOptions: jest.fn().mockReturnValue({ appUrl: 'http://localhost:3000' }),
      sendTemplate: jest.fn(),
    };

    const service = new NotificationRetryService(
      prisma as unknown as PrismaService,
      notifications as unknown as NotificationsService,
      pricing,
    );

    const res = await service.retryFailedEmails();
    expect(res).toEqual({ scannedCount: 1, retriedCount: 0, sentCount: 0, skippedCount: 1 });
    expect(notifications.sendTemplate).not.toHaveBeenCalled();
    expect(prisma.notificationLog.update).toHaveBeenCalledWith({
      where: { id: 'log-stale' },
      data: { nextRetryAt: null },
    });
  });

  it('never retries BOOKING_CONFIRMED_CUSTOMER on an anomalyFlag late-payment booking', async () => {
    const prisma = {
      notificationLog: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'log-anom',
            userId: 'cust-1',
            bookingId: 'bkg-1',
            recipient: 'maya@example.com',
            eventType: 'BOOKING_CONFIRMED_CUSTOMER',
            sourceEventId: 'payment:pay-1:succeeded',
            status: NotificationStatus.FAILED,
            attemptCount: 1,
            nextRetryAt: new Date(Date.now() - 60_000),
          },
        ]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        update: jest.fn().mockResolvedValue({}),
      },
      booking: {
        findUnique: jest.fn().mockResolvedValue(
          makeBooking({
            status: BookingStatus.EXPIRED,
            payment: {
              ...makeBooking().payment,
              anomalyFlag: true,
            },
          }),
        ),
      },
    };
    const notifications = {
      isEmailDeliveryEnabled: jest.fn().mockReturnValue(true),
      buildBookingDetailsUrl: jest.fn((id: string) => `http://localhost:3000/dashboard/bookings/${id}`),
      getBrandOptions: jest.fn().mockReturnValue({ appUrl: 'http://localhost:3000' }),
      sendTemplate: jest.fn(),
    };

    const service = new NotificationRetryService(
      prisma as unknown as PrismaService,
      notifications as unknown as NotificationsService,
      pricing,
    );

    const res = await service.retryFailedEmails();
    expect(res).toEqual({ scannedCount: 1, retriedCount: 0, sentCount: 0, skippedCount: 1 });
    expect(notifications.sendTemplate).not.toHaveBeenCalled();
  });
});
