import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import { BookingStatus, BusinessStatus, UserRole } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/main.config';
import { PrismaService } from '../../src/prisma/prisma.service';

describe('NearKart Availability & Reviews NK-6 (e2e)', () => {
  let app: NestExpressApplication;
  const bizId = 'biz-nk6';
  const svcId = '33333333-3333-4333-8333-333333333333';
  const bookingId = '44444444-4444-4444-8444-444444444444';

  const users: Array<{
    id: string;
    email: string;
    passwordHash: string;
    firstName: string;
    lastName: string;
    phone: string | null;
    role: UserRole;
    avatarUrl: string | null;
    emailVerified: boolean;
    isActive: boolean;
    passwordChangedAt: Date | null;
    createdAt: Date;
    business: { id: string } | null;
  }> = [];
  const hours: Array<{
    id: string;
    businessId: string;
    dayOfWeek: number;
    openTime: string | null;
    closeTime: string | null;
    isClosed: boolean;
  }> = [];
  const blockedTimes: Array<{
    id: string;
    businessId: string;
    startAt: Date;
    endAt: Date;
    reason: string | null;
  }> = [];
  const reviews: Array<{
    id: string;
    bookingId: string;
    customerId: string;
    businessId: string;
    rating: number;
    comment: string | null;
    isVisible: boolean;
    createdAt: Date;
  }> = [];
  const bizMeta = {
    averageRating: 0,
    reviewCount: 0,
  };

  let ownerId = '';
  let customerId = '';

  const mockPrisma = {
    $connect: jest.fn().mockResolvedValue(undefined),
    $disconnect: jest.fn().mockResolvedValue(undefined),
    $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    user: {
      findUnique: jest.fn(async (args: { where: { id?: string; email?: string } }) => {
        const u = users.find((x) =>
          args.where.id ? x.id === args.where.id : x.email === args.where.email,
        );
        return u ? { ...u } : null;
      }),
      create: jest.fn(async (args: { data: Record<string, unknown> }) => {
        const u = {
          id: `u-${users.length + 1}`,
          email: args.data.email as string,
          passwordHash: args.data.passwordHash as string,
          firstName: args.data.firstName as string,
          lastName: args.data.lastName as string,
          phone: null,
          role: args.data.role as UserRole,
          avatarUrl: null,
          emailVerified: false,
          isActive: true,
          passwordChangedAt: null,
          createdAt: new Date(),
          business: null,
        };
        users.push(u);
        return { ...u };
      }),
    },
    refreshSession: { create: jest.fn().mockResolvedValue({ id: 's-1' }) },
    authToken: {
      deleteMany: jest.fn(async () => ({ count: 0 })),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      create: jest.fn().mockResolvedValue({ id: 't-1' }),
    },
    notificationLog: {
      findUnique: jest.fn().mockResolvedValue(null),
      upsert: jest.fn().mockResolvedValue({}),
    },
    business: {
      findUnique: jest.fn(async (args: { where: { slug?: string; ownerId?: string } }) => {
        if (args.where.slug && args.where.slug !== 'austin-glow') return null;
        if (args.where.ownerId && args.where.ownerId !== ownerId) return null;
        return {
          id: bizId,
          ownerId,
          slug: 'austin-glow',
          status: BusinessStatus.ACTIVE,
          timezone: 'America/Chicago',
          slotIntervalMinutes: 30,
          minLeadTimeMinutes: 60,
          bufferMinutes: 0,
          maxAdvanceDays: 90,
          owner: { isActive: true },
        };
      }),
      update: jest.fn(async (args: { data: { averageRating: number; reviewCount: number } }) => {
        bizMeta.averageRating = args.data.averageRating;
        bizMeta.reviewCount = args.data.reviewCount;
        return bizMeta;
      }),
    },
    service: {
      findFirst: jest.fn(async (args: { where: { id: string } }) =>
        args.where.id === svcId ? { id: svcId, durationMinutes: 60 } : null,
      ),
    },
    businessHours: {
      findMany: jest.fn(async () => hours),
      findUnique: jest.fn(async (args: { where: { businessId_dayOfWeek: { dayOfWeek: number } } }) =>
        hours.find((h) => h.dayOfWeek === args.where.businessId_dayOfWeek.dayOfWeek) ?? null,
      ),
      deleteMany: jest.fn(async () => {
        hours.length = 0;
        return { count: 0 };
      }),
      createMany: jest.fn(async (args: { data: Array<typeof hours[number]> }) => {
        for (const row of args.data) {
          hours.push({ ...row, id: `h-${hours.length + 1}` });
        }
        return { count: args.data.length };
      }),
    },
    businessBlockedTime: {
      findMany: jest.fn(async () => blockedTimes),
      create: jest.fn(async (args: { data: { businessId: string; startAt: Date; endAt: Date; reason: string | null } }) => {
        const b = { id: '55555555-5555-4555-8555-555555555555', ...args.data };
        blockedTimes.push(b);
        return b;
      }),
      findUnique: jest.fn(async (args: { where: { id: string } }) =>
        blockedTimes.find((b) => b.id === args.where.id) ?? null,
      ),
      delete: jest.fn(async (args: { where: { id: string } }) => {
        const idx = blockedTimes.findIndex((b) => b.id === args.where.id);
        if (idx >= 0) blockedTimes.splice(idx, 1);
        return {};
      }),
    },
    booking: {
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn(async (args: { where: { id: string } }) => {
        if (args.where.id !== bookingId) return null;
        return {
          id: bookingId,
          customerId,
          status: BookingStatus.COMPLETED,
          business: { id: bizId, ownerId },
          review: reviews.find((r) => r.bookingId === bookingId) ?? null,
        };
      }),
    },
    review: {
      create: jest.fn(async (args: { data: { bookingId: string; customerId: string; businessId: string; rating: number; comment: string | null; isVisible: boolean } }) => {
        const r = { id: `rev-${reviews.length + 1}`, ...args.data, createdAt: new Date() };
        reviews.push(r);
        const cust = users.find((u) => u.id === args.data.customerId)!;
        return { ...r, customer: { firstName: cust.firstName, lastName: cust.lastName } };
      }),
      aggregate: jest.fn(async () => ({
        _avg: { rating: reviews.reduce((a, b) => a + b.rating, 0) / Math.max(reviews.length, 1) },
        _count: { _all: reviews.length },
      })),
      count: jest.fn(async () => reviews.length),
      findMany: jest.fn(async () =>
        reviews.map((r) => {
          const cust = users.find((u) => u.id === r.customerId)!;
          return {
            id: r.id,
            rating: r.rating,
            comment: r.comment,
            createdAt: r.createdAt,
            customer: { firstName: cust.firstName, lastName: cust.lastName },
          };
        }),
      ),
    },
    $transaction: jest.fn(),
  };
  mockPrisma.$transaction.mockImplementation(async (arg: unknown) => {
    if (typeof arg === 'function') {
      return (arg as (tx: typeof mockPrisma) => Promise<unknown>)(mockPrisma);
    }
    return Promise.all(arg as Promise<unknown>[]);
  });

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>({ bodyParser: false });
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('manages hours, blocked times, public availability, and verified reviews with strict RBAC and zero PII', async () => {
    const ownerRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'owner-nk6@example.com',
        password: 'StrongPassword1!',
        firstName: 'Olivia',
        lastName: 'Owner',
        role: 'BUSINESS_OWNER',
      })
      .expect(201);
    ownerId = ownerRes.body.data.user.id;
    const ownerToken: string = ownerRes.body.data.accessToken;

    const custRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'customer-nk6@example.com',
        password: 'StrongPassword1!',
        firstName: 'Elena',
        lastName: 'Garcia',
        role: 'CUSTOMER',
      })
      .expect(201);
    customerId = custRes.body.data.user.id;
    const custToken: string = custRes.body.data.accessToken;

    // Customer blocked from managing owner hours (403)
    await request(app.getHttpServer())
      .put('/api/v1/owner/availability/hours')
      .set('Authorization', `Bearer ${custToken}`)
      .send({ hours: [{ dayOfWeek: 0, isClosed: true }] })
      .expect(403);

    // Owner sets all 7 days (09:00-12:00)
    const hoursPayload = Array.from({ length: 7 }, (_, d) => ({
      dayOfWeek: d,
      isClosed: false,
      openTime: '09:00',
      closeTime: '12:00',
    }));
    await request(app.getHttpServer())
      .put('/api/v1/owner/availability/hours')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ hours: hoursPayload })
      .expect(200);

    // Public availability for tomorrow returns slots in America/Chicago
    const tomorrow = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
    const availRes = await request(app.getHttpServer())
      .get(`/api/v1/businesses/austin-glow/availability?serviceId=${svcId}&date=${tomorrow}`)
      .expect(200);
    expect(availRes.body.data.timezone).toBe('America/Chicago');
    expect(availRes.body.data.slots.length).toBeGreaterThan(0);

    // Past date rejected (400)
    await request(app.getHttpServer())
      .get(`/api/v1/businesses/austin-glow/availability?serviceId=${svcId}&date=2020-01-01`)
      .expect(400);

    // Blocked time create & delete
    const blk = await request(app.getHttpServer())
      .post('/api/v1/owner/availability/blocked-times')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        startAt: '2027-01-20T15:00:00.000Z',
        endAt: '2027-01-20T17:00:00.000Z',
        reason: 'Maintenance',
      })
      .expect(201);
    await request(app.getHttpServer())
      .delete(`/api/v1/owner/availability/blocked-times/${blk.body.data.blockedTime.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);

    // Invalid rating rejected (400)
    await request(app.getHttpServer())
      .post(`/api/v1/bookings/${bookingId}/review`)
      .set('Authorization', `Bearer ${custToken}`)
      .send({ rating: 6, comment: 'Too high' })
      .expect(400);

    // Valid review creation succeeds & updates rating aggregate
    const rev = await request(app.getHttpServer())
      .post(`/api/v1/bookings/${bookingId}/review`)
      .set('Authorization', `Bearer ${custToken}`)
      .send({ rating: 5, comment: 'Loved it!' })
      .expect(201);
    expect(rev.body.data.author).toEqual({ firstName: 'Elena', lastInitial: 'G.' });
    expect(bizMeta).toEqual({ averageRating: 5, reviewCount: 1 });

    // Duplicate review rejected (409)
    await request(app.getHttpServer())
      .post(`/api/v1/bookings/${bookingId}/review`)
      .set('Authorization', `Bearer ${custToken}`)
      .send({ rating: 4 })
      .expect(409);

    // Public reviews list leaks zero PII
    const listRes = await request(app.getHttpServer())
      .get('/api/v1/businesses/austin-glow/reviews')
      .expect(200);
    expect(listRes.body.data.total).toBe(1);
    expect(JSON.stringify(listRes.body)).not.toContain('customer-nk6@example.com');
    expect(JSON.stringify(listRes.body)).not.toContain('Garcia');
  });
});
