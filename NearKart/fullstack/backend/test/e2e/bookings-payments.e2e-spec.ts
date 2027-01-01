import { JwtService } from '@nestjs/jwt';
import { Test, type TestingModule } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  BookingStatus,
  BusinessStatus,
  PaymentStatus,
  UserRole,
  WebhookProcessingStatus,
} from '@prisma/client';
import Stripe from 'stripe';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/main.config';
import { NotificationsService } from '../../src/modules/notifications/notifications.service';
import { StripeService } from '../../src/modules/payments/stripe.service';
import { PrismaService } from '../../src/prisma/prisma.service';

const E2E_BIZ_ID = '22222222-2222-4222-8222-222222222222';
const E2E_SVC_ID = '33333333-3333-4333-8333-333333333333';
const E2E_CUST_ID = '44444444-4444-4444-8444-444444444444';
const E2E_OWNER_ID = '55555555-5555-4555-8555-555555555555';
const E2E_BOOKING_ID = '66666666-6666-4666-8666-666666666666';

function futureOpenSlot(): string {
  const d = new Date(Date.now() + 7 * 86_400_000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Chicago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${day}T16:00:00.000Z`;
}

describe('NearKart Bookings & Stripe Webhooks NK-7 (e2e)', () => {
  let app: NestExpressApplication;
  let customerToken: string;
  let ownerToken: string;
  let webhookSecret: string;

  const users = new Map<string, { id: string; email: string; firstName: string; lastName: string; role: UserRole; isActive: boolean; passwordChangedAt: Date | null }>();
  const webhookEvents = new Map<string, { stripeEventId: string; processingStatus: WebhookProcessingStatus; updatedAt: Date }>();
  let storedBooking: Record<string, unknown> | null = null;
  let stripeCreateCalls = 0;
  let nextExpireOutcome: 'expired' | 'already_completed' = 'expired';

  const makeRelations = () => ({
    business: {
      id: E2E_BIZ_ID,
      ownerId: E2E_OWNER_ID,
      name: 'Glow Studio',
      slug: 'glow-studio',
      owner: { id: E2E_OWNER_ID, email: 'owner@nearkart.test', firstName: 'Olivia', isActive: true },
    },
    customer: { id: E2E_CUST_ID, email: 'cust@nearkart.test', firstName: 'Clara' },
    payment: storedBooking
      ? (storedBooking.payment as Record<string, unknown>)
      : null,
  });

  const mockPrisma: Record<string, unknown> = {
    onModuleInit: jest.fn(),
    onModuleDestroy: jest.fn(),
    $queryRaw: jest.fn().mockImplementation(async () => [{ num: '42' }]),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn(async (arg: unknown): Promise<unknown> => {
      if (typeof arg === 'function') {
        return (arg as (tx: Record<string, unknown>) => Promise<unknown>)(mockPrisma);
      }
      return Promise.all(arg as Promise<unknown>[]);
    }),
    user: {
      findUnique: jest.fn().mockImplementation(({ where }: { where: { id: string } }) =>
        Promise.resolve(users.get(where.id) ?? null),
      ),
    },
    business: {
      findUnique: jest.fn().mockImplementation(({ where }: { where: { id?: string; ownerId?: string } }) => {
        if (where.id === E2E_BIZ_ID || where.ownerId === E2E_OWNER_ID) {
          return Promise.resolve({
            id: E2E_BIZ_ID,
            ownerId: E2E_OWNER_ID,
            name: 'Glow Studio',
            slug: 'glow-studio',
            timezone: 'America/Chicago',
            status: BusinessStatus.ACTIVE,
            cancellationHours: 24,
            slotIntervalMinutes: 15,
            minLeadTimeMinutes: 60,
            bufferMinutes: 0,
            maxAdvanceDays: 90,
            owner: { id: E2E_OWNER_ID, email: 'owner@nearkart.test', firstName: 'Olivia', isActive: true },
          });
        }
        return Promise.resolve(null);
      }),
    },
    service: {
      findFirst: jest.fn().mockImplementation(({ where }: { where: { id: string } }) => {
        if (where.id === E2E_SVC_ID) {
          return Promise.resolve({
            id: E2E_SVC_ID,
            businessId: E2E_BIZ_ID,
            name: 'Austin Glow Facial',
            durationMinutes: 60,
            priceCents: 9500,
            isActive: true,
          });
        }
        return Promise.resolve(null);
      }),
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
    booking: {
      findUnique: jest.fn().mockImplementation(({ where }: { where: { id?: string; customerId_idempotencyKey?: { idempotencyKey: string } } }) => {
        if (!storedBooking) return Promise.resolve(null);
        if (where.id && storedBooking.id === where.id) {
          return Promise.resolve({ ...storedBooking, ...makeRelations() });
        }
        if (
          where.customerId_idempotencyKey &&
          storedBooking.idempotencyKey === where.customerId_idempotencyKey.idempotencyKey
        ) {
          return Promise.resolve({ ...storedBooking, ...makeRelations() });
        }
        return Promise.resolve(null);
      }),
      findUniqueOrThrow: jest.fn().mockImplementation(() =>
        Promise.resolve({ ...(storedBooking as Record<string, unknown>), ...makeRelations() }),
      ),
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(storedBooking ? 1 : 0),
      create: jest.fn().mockImplementation(({ data }: { data: Record<string, unknown> }) => {
        const paymentCreate = (data.payment as { create: Record<string, unknown> }).create;
        storedBooking = {
          ...data,
          id: E2E_BOOKING_ID,
          createdAt: new Date(),
          updatedAt: new Date(),
          cancellationReason: null,
          cancelledAt: null,
          completedAt: null,
          noShowMarkedAt: null,
          autoCompleted: false,
          payment: {
            id: 'pay-e2e-1',
            bookingId: E2E_BOOKING_ID,
            ...paymentCreate,
            refundedAmountCents: 0,
            stripeCheckoutSessionId: null,
            stripeCheckoutUrl: null,
            stripePaymentIntentId: null,
            paidAt: null,
            refundedAt: null,
            failureReason: null,
            anomalyFlag: false,
            refunds: [],
          },
        };
        return Promise.resolve({ ...storedBooking, ...makeRelations() });
      }),
      update: jest.fn().mockImplementation(({ data }: { data: Record<string, unknown> }) => {
        if (!storedBooking) return Promise.resolve(null);
        const { payment, ...rest } = data;
        storedBooking = { ...storedBooking, ...rest };
        if (payment && typeof payment === 'object' && 'update' in payment) {
          const pUpdate = (payment as { update: Record<string, unknown> }).update;
          storedBooking.payment = {
            ...(storedBooking.payment as Record<string, unknown>),
            ...pUpdate,
          };
        }
        return Promise.resolve({ ...storedBooking, ...makeRelations() });
      }),
      updateMany: jest.fn().mockImplementation(({ data }: { data: Record<string, unknown> }) => {
        if (!storedBooking) return Promise.resolve({ count: 0 });
        storedBooking = { ...storedBooking, ...data };
        return Promise.resolve({ count: 1 });
      }),
    },
    payment: {
      findFirst: jest.fn().mockImplementation(() => {
        if (!storedBooking) return Promise.resolve(null);
        return Promise.resolve({
          ...(storedBooking.payment as Record<string, unknown>),
          booking: { ...storedBooking, ...makeRelations() },
        });
      }),
      update: jest.fn().mockImplementation(({ data }: { data: Record<string, unknown> }) => {
        if (storedBooking) {
          storedBooking.payment = {
            ...(storedBooking.payment as Record<string, unknown>),
            ...data,
          };
        }
        return Promise.resolve({});
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    stripeWebhookEvent: {
      create: jest.fn().mockImplementation(({ data }: { data: { stripeEventId: string; processingStatus: WebhookProcessingStatus } }) => {
        if (webhookEvents.has(data.stripeEventId)) {
          return Promise.reject({ code: 'P2002' });
        }
        webhookEvents.set(data.stripeEventId, {
          stripeEventId: data.stripeEventId,
          processingStatus: data.processingStatus,
          updatedAt: new Date(),
        });
        return Promise.resolve({});
      }),
      findUnique: jest.fn().mockImplementation(({ where }: { where: { stripeEventId: string } }) =>
        Promise.resolve(webhookEvents.get(where.stripeEventId) ?? null),
      ),
      update: jest.fn().mockImplementation(({ where, data }: { where: { stripeEventId: string }; data: { processingStatus: WebhookProcessingStatus } }) => {
        const cur = webhookEvents.get(where.stripeEventId);
        if (cur) {
          webhookEvents.set(where.stripeEventId, {
            ...cur,
            processingStatus: data.processingStatus,
            updatedAt: new Date(),
          });
        }
        return Promise.resolve({});
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };

  const mockNotifications = {
    sendBookingConfirmed: jest.fn().mockResolvedValue(undefined),
    sendBookingCancelled: jest.fn().mockResolvedValue(undefined),
    sendBookingExpired: jest.fn().mockResolvedValue(undefined),
    sendPaymentFailed: jest.fn().mockResolvedValue(undefined),
    sendLatePaymentRefund: jest.fn().mockResolvedValue(undefined),
    sendRefundProcessed: jest.fn().mockResolvedValue(undefined),
  };

  beforeAll(async () => {
    webhookSecret = process.env.STRIPE_WEBHOOK_SECRET ?? 'whsec_e2e_placeholder';
    users.set(E2E_CUST_ID, {
      id: E2E_CUST_ID,
      email: 'cust@nearkart.test',
      firstName: 'Clara',
      lastName: 'Client',
      role: UserRole.CUSTOMER,
      isActive: true,
      passwordChangedAt: null,
    });
    users.set(E2E_OWNER_ID, {
      id: E2E_OWNER_ID,
      email: 'owner@nearkart.test',
      firstName: 'Olivia',
      lastName: 'Owner',
      role: UserRole.BUSINESS_OWNER,
      isActive: true,
      passwordChangedAt: null,
    });

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .overrideProvider(NotificationsService)
      .useValue(mockNotifications)
      .compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>({ bodyParser: false });
    configureApp(app);

    const stripeService = app.get(StripeService);
    jest.spyOn(stripeService, 'createCheckoutSession').mockImplementation(async () => {
      stripeCreateCalls += 1;
      return {
        sessionId: 'cs_test_e2e_1',
        checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_test_e2e_1',
      };
    });
    jest.spyOn(stripeService, 'expireCheckoutSession').mockImplementation(async () => ({
      outcome: nextExpireOutcome,
    }));

    const jwt = app.get(JwtService);
    const jwtSecret = process.env.JWT_SECRET ?? 'test-only-jwt-secret-min-32-chars-ok';
    customerToken = await jwt.signAsync(
      {
        sub: E2E_CUST_ID,
        email: 'cust@nearkart.test',
        role: UserRole.CUSTOMER,
      },
      { secret: jwtSecret },
    );
    ownerToken = await jwt.signAsync(
      {
        sub: E2E_OWNER_ID,
        email: 'owner@nearkart.test',
        role: UserRole.BUSINESS_OWNER,
      },
      { secret: jwtSecret },
    );

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    storedBooking = null;
    webhookEvents.clear();
    stripeCreateCalls = 0;
    nextExpireOutcome = 'expired';
    jest.clearAllMocks();
  });

  it('rejects client-tampered priceCents via ValidationPipe (400)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        businessId: E2E_BIZ_ID,
        serviceId: E2E_SVC_ID,
        startAt: futureOpenSlot(),
        priceCents: 100,
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.status).toBe(400);
  });

  it('creates booking (201), replays Idempotency-Key (200), confirms strictly on signed webhook, and deduplicates repeat webhook', async () => {
    const slot = futureOpenSlot();

    // 1. Create booking (201)
    const created = await request(app.getHttpServer())
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${customerToken}`)
      .set('Idempotency-Key', 'e2e-idem-1')
      .send({ businessId: E2E_BIZ_ID, serviceId: E2E_SVC_ID, startAt: slot })
      .expect(201);

    expect(created.body.success).toBe(true);
    expect(created.body.status).toBe(201);
    expect(created.body.data.booking.totalCents).toBe(9500);
    expect(created.body.data.booking.status).toBe(BookingStatus.PENDING_PAYMENT);
    expect(stripeCreateCalls).toBe(1);

    // 2. Replay same Idempotency-Key (200, no duplicate Checkout Session)
    const replay = await request(app.getHttpServer())
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${customerToken}`)
      .set('Idempotency-Key', 'e2e-idem-1')
      .send({ businessId: E2E_BIZ_ID, serviceId: E2E_SVC_ID, startAt: slot })
      .expect(200);

    expect(replay.body.data.checkoutUrl).toBe('https://checkout.stripe.com/c/pay/cs_test_e2e_1');
    expect(stripeCreateCalls).toBe(1);

    // 3. Owner self-booking blocked (403)
    await request(app.getHttpServer())
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ businessId: E2E_BIZ_ID, serviceId: E2E_SVC_ID, startAt: slot })
      .expect(403);

    // 4. Webhook missing signature -> 400
    await request(app.getHttpServer())
      .post('/api/v1/webhooks/stripe')
      .set('Content-Type', 'application/json')
      .send('{"id":"evt_missing_sig"}')
      .expect(400);

    // 5. Webhook invalid signature -> 400
    await request(app.getHttpServer())
      .post('/api/v1/webhooks/stripe')
      .set('Content-Type', 'application/json')
      .set('Stripe-Signature', 't=123,v1=invalid')
      .send('{"id":"evt_bad_sig"}')
      .expect(400);

    // 6. Valid signed checkout.session.completed -> confirms booking
    const payload = JSON.stringify({
      id: 'evt_e2e_paid_1',
      object: 'event',
      api_version: '2026-01-01',
      created: Math.floor(Date.now() / 1000),
      livemode: false,
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_test_e2e_1',
          payment_status: 'paid',
          amount_total: 9500,
          currency: 'usd',
          payment_intent: 'pi_test_e2e_1',
          metadata: { bookingId: E2E_BOOKING_ID },
        },
      },
    });
    const helper = new Stripe('sk_test_e2e_helper_only');
    const sig = helper.webhooks.generateTestHeaderString({
      payload,
      secret: webhookSecret,
    });

    const whOk = await request(app.getHttpServer())
      .post('/api/v1/webhooks/stripe')
      .set('Content-Type', 'application/json')
      .set('Stripe-Signature', sig)
      .send(payload)
      .expect(200);

    expect(whOk.body.data.outcome).toBe('processed');
    expect(storedBooking?.status).toBe(BookingStatus.CONFIRMED);
    expect((storedBooking?.payment as Record<string, unknown>).status).toBe(PaymentStatus.SUCCEEDED);
    expect(mockNotifications.sendBookingConfirmed).toHaveBeenCalledTimes(1);
    expect(mockNotifications.sendBookingConfirmed).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceEventId: expect.stringMatching(/^payment:.+:succeeded$/),
        customerEmail: 'cust@nearkart.test',
        customerContext: expect.objectContaining({
          currency: 'USD',
          paymentStatusLabel: 'Paid',
          transactionReference: 'pi_test_e2e_1',
        }),
      }),
    );

    // 7. Duplicate signed event -> 200 no-op (zero duplicate emails)
    const whDup = await request(app.getHttpServer())
      .post('/api/v1/webhooks/stripe')
      .set('Content-Type', 'application/json')
      .set('Stripe-Signature', sig)
      .send(payload)
      .expect(200);

    expect(whDup.body.data.outcome).toBe('duplicate');
    expect(mockNotifications.sendBookingConfirmed).toHaveBeenCalledTimes(1);
  });

  it('returns 202 FINALIZING_AUTO_REFUND when cancelling a hold that completed concurrently', async () => {
    const slot = futureOpenSlot();
    await request(app.getHttpServer())
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ businessId: E2E_BIZ_ID, serviceId: E2E_SVC_ID, startAt: slot })
      .expect(201);

    nextExpireOutcome = 'already_completed';

    const cancelRes = await request(app.getHttpServer())
      .post(`/api/v1/bookings/${E2E_BOOKING_ID}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ reason: 'Race test' })
      .expect(202);

    expect(cancelRes.body.status).toBe(202);
    expect(cancelRes.body.data.paymentStatus).toBe('FINALIZING_AUTO_REFUND');
  });
});
