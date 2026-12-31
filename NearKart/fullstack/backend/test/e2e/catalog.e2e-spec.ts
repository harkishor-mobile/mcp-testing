import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import { BusinessStatus, UserRole } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/main.config';
import { GeoapifyService } from '../../src/modules/location/geoapify.service';
import { CloudinaryService } from '../../src/modules/uploads/cloudinary.service';
import { PrismaService } from '../../src/prisma/prisma.service';

interface FakeBiz {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  description: string;
  phone: string;
  email: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
  status: BusinessStatus;
  isVerified: boolean;
  submittedForReviewAt: Date | null;
  approvedAt: Date | null;
  cancellationHours: number;
  slotIntervalMinutes: number;
  minLeadTimeMinutes: number;
  bufferMinutes: number;
  maxAdvanceDays: number;
  averageRating: number;
  reviewCount: number;
}

describe('NearKart Catalog: Categories, Businesses & Services (e2e)', () => {
  let app: NestExpressApplication;
  const catId = '11111111-1111-4111-8111-111111111111';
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
  const businesses: FakeBiz[] = [];
  const services: Array<{
    id: string;
    businessId: string;
    categoryId: string;
    name: string;
    description: string | null;
    durationMinutes: number;
    priceCents: number;
    currency: string;
    imageUrl: string | null;
    imagePublicId: string | null;
    isActive: boolean;
    displayOrder: number;
    createdAt: Date;
    updatedAt: Date;
  }> = [];

  const mockGeo = {
    geocodeAddress: jest.fn().mockResolvedValue({
      formattedAddress: '1200 S Congress Ave, Austin, TX 78704, US',
      addressLine1: '1200 S Congress Ave',
      city: 'Austin',
      state: 'TX',
      postalCode: '78704',
      country: 'US',
      latitude: 30.2512,
      longitude: -97.7495,
      withinGreaterAustin: true,
    }),
    isWithinAustinBounds: jest.fn().mockReturnValue(true),
    assertValidCoordinates: jest.fn(),
  };

  const mockCloudinary = {
    uploadImage: jest.fn(),
    replaceImage: jest.fn(),
    buildOptimizedUrl: jest.fn((id: string) => `https://cdn.example/${id}`),
    getOwnerPrefix: jest.fn((_p: string, id: string) => `nearkart/businesses/${id}/`),
    assertOwnershipPrefix: jest.fn(),
    deleteAssetSafely: jest.fn(),
  };

  const categoryRow = {
    id: catId,
    name: 'Hair Salon & Styling',
    slug: 'hair-salon-styling',
    description: 'Haircuts and styling',
    icon: 'scissors',
    displayOrder: 1,
    isActive: true,
  };

  const mockPrisma = {
    $connect: jest.fn().mockResolvedValue(undefined),
    $disconnect: jest.fn().mockResolvedValue(undefined),
    $queryRaw: jest.fn().mockResolvedValue([{ total: BigInt(0) }]),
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
    category: {
      findMany: jest.fn().mockResolvedValue([categoryRow]),
      findFirst: jest.fn(async (args: { where: { slug?: string; id?: string } }) => {
        if (args.where.slug && args.where.slug === categoryRow.slug) return categoryRow;
        if (args.where.id && args.where.id === categoryRow.id) return categoryRow;
        return null;
      }),
    },
    business: {
      findUnique: jest.fn(async (args: { where: { ownerId?: string; slug?: string; id?: string } }) => {
        const b = businesses.find((x) =>
          args.where.ownerId
            ? x.ownerId === args.where.ownerId
            : args.where.slug
              ? x.slug === args.where.slug
              : x.id === args.where.id,
        );
        if (!b) return null;
        return {
          ...b,
          owner: { isActive: true },
          categories: [{ category: { id: catId, name: categoryRow.name, slug: categoryRow.slug } }],
          images: [],
          hours: [],
          services: services.filter((s) => s.businessId === b.id && s.isActive),
        };
      }),
      create: jest.fn(async (args: { data: Record<string, unknown> }) => {
        const b: FakeBiz = {
          id: `biz-${businesses.length + 1}`,
          ownerId: args.data.ownerId as string,
          name: args.data.name as string,
          slug: args.data.slug as string,
          description: args.data.description as string,
          phone: args.data.phone as string,
          email: args.data.email as string,
          addressLine1: args.data.addressLine1 as string,
          addressLine2: null,
          city: args.data.city as string,
          state: args.data.state as string,
          postalCode: args.data.postalCode as string,
          country: 'US',
          latitude: Number(args.data.latitude),
          longitude: Number(args.data.longitude),
          timezone: 'America/Chicago',
          status: BusinessStatus.DRAFT,
          isVerified: false,
          submittedForReviewAt: null,
          approvedAt: null,
          cancellationHours: 24,
          slotIntervalMinutes: 15,
          minLeadTimeMinutes: 60,
          bufferMinutes: 0,
          maxAdvanceDays: 90,
          averageRating: 0,
          reviewCount: 0,
        };
        businesses.push(b);
        return {
          ...b,
          categories: [{ category: { id: catId, name: categoryRow.name, slug: categoryRow.slug } }],
          images: [],
          services: [],
          hours: [],
        };
      }),
      update: jest.fn(async (args: { where: { id: string }; data: Partial<FakeBiz> }) => {
        const b = businesses.find((x) => x.id === args.where.id)!;
        Object.assign(b, args.data);
        return b;
      }),
    },
    service: {
      findMany: jest.fn(async (args: { where: { businessId: string } }) =>
        services
          .filter((s) => s.businessId === args.where.businessId)
          .map((s) => ({ ...s, category: { id: catId, name: categoryRow.name, slug: categoryRow.slug } })),
      ),
      findFirst: jest.fn().mockResolvedValue(null),
      findUnique: jest.fn(async (args: { where: { id: string } }) => {
        const s = services.find((x) => x.id === args.where.id);
        return s ? { ...s } : null;
      }),
      create: jest.fn(async (args: { data: Record<string, unknown> }) => {
        const s = {
          id: '22222222-2222-4222-8222-222222222222',
          businessId: args.data.businessId as string,
          categoryId: args.data.categoryId as string,
          name: args.data.name as string,
          description: (args.data.description as string | null) ?? null,
          durationMinutes: args.data.durationMinutes as number,
          priceCents: args.data.priceCents as number,
          currency: 'USD',
          imageUrl: null,
          imagePublicId: null,
          isActive: true,
          displayOrder: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        services.push(s);
        return { ...s, category: { id: catId, name: categoryRow.name, slug: categoryRow.slug } };
      }),
      update: jest.fn(async (args: { where: { id: string }; data: Record<string, unknown> }) => {
        const s = services.find((x) => x.id === args.where.id)!;
        Object.assign(s, args.data);
        return { ...s, category: { id: catId, name: categoryRow.name, slug: categoryRow.slug } };
      }),
      count: jest.fn(async (args: { where: { businessId: string; isActive: boolean } }) =>
        services.filter((s) => s.businessId === args.where.businessId && s.isActive === args.where.isActive).length,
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
      .overrideProvider(GeoapifyService)
      .useValue(mockGeo)
      .overrideProvider(CloudinaryService)
      .useValue(mockCloudinary)
      .compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>({ bodyParser: false });
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('serves public categories and search with ADR-17 envelopes', async () => {
    const catRes = await request(app.getHttpServer()).get('/api/v1/categories').expect(200);
    expect(catRes.body).toMatchObject({ success: true, status: 200 });
    expect(catRes.body.data).toHaveLength(1);

    await request(app.getHttpServer()).get('/api/v1/categories/nonexistent').expect(404);

    const searchRes = await request(app.getHttpServer()).get('/api/v1/businesses').expect(200);
    expect(searchRes.body).toMatchObject({
      success: true,
      status: 200,
      data: { items: [], page: 1, limit: 12, total: 0, totalPages: 0 },
    });
  });

  it('enforces RBAC, 1:1 business rule, service validation, and last-active-service auto-pause', async () => {
    // Register CUSTOMER -> blocked 403 on owner routes
    const cust = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'cust-nk5@example.com',
        password: 'StrongPassword1!',
        firstName: 'Cust',
        lastName: 'One',
        role: 'CUSTOMER',
      })
      .expect(201);
    await request(app.getHttpServer())
      .get('/api/v1/owner/business')
      .set('Authorization', `Bearer ${cust.body.data.accessToken}`)
      .expect(403);

    // Register BUSINESS_OWNER
    const owner = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'owner-nk5@example.com',
        password: 'StrongPassword1!',
        firstName: 'Own',
        lastName: 'Er',
        role: 'BUSINESS_OWNER',
      })
      .expect(201);
    const token: string = owner.body.data.accessToken;

    const bizPayload = {
      name: 'Austin Glow Studio',
      description: 'Modern beauty studio in South Congress Austin.',
      categoryIds: [catId],
      phone: '+15125550101',
      email: 'hello@austinglow.example',
      addressLine1: '1200 S Congress Ave',
      city: 'Austin',
      state: 'TX',
      postalCode: '78704',
    };

    const created = await request(app.getHttpServer())
      .post('/api/v1/owner/business')
      .set('Authorization', `Bearer ${token}`)
      .send(bizPayload)
      .expect(201);
    expect(created.body.data.status).toBe('DRAFT');

    // Duplicate business rejected (409)
    await request(app.getHttpServer())
      .post('/api/v1/owner/business')
      .set('Authorization', `Bearer ${token}`)
      .send(bizPayload)
      .expect(409);

    // DRAFT business hidden publicly (404)
    await request(app.getHttpServer())
      .get('/api/v1/businesses/austin-glow-studio')
      .expect(404);

    // Validation: priceCents < 50 rejected (400)
    await request(app.getHttpServer())
      .post('/api/v1/owner/services')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Quick Trim',
        categoryId: catId,
        durationMinutes: 30,
        priceCents: 25,
      })
      .expect(400);

    // Create valid service
    const svc = await request(app.getHttpServer())
      .post('/api/v1/owner/services')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Signature Blowout',
        categoryId: catId,
        durationMinutes: 60,
        priceCents: 6500,
      })
      .expect(201);
    expect(svc.body.data.priceCents).toBe(6500);

    // Simulate operator approval (ACTIVE) then deactivate last active service -> auto-paused!
    businesses[0].status = BusinessStatus.ACTIVE;
    const del = await request(app.getHttpServer())
      .delete(`/api/v1/owner/services/${svc.body.data.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(del.body.data.businessAutoPaused).toBe(true);
    expect(businesses[0].status).toBe(BusinessStatus.PAUSED);
  });
});
