import { JwtService } from '@nestjs/jwt';
import { Test, type TestingModule } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { UserRole } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/main.config';
import { PrismaService } from '../../src/prisma/prisma.service';

const OWNER_ID = '99999999-9999-4999-8999-999999999999';
const BIZ_ID = '88888888-8888-4888-8888-888888888888';

describe('NearKart NK-8 Swagger Audit, Global Search Assets & Standardized Lists (e2e)', () => {
  let app: NestExpressApplication;
  let ownerToken: string;

  const mockPrisma = {
    onModuleInit: jest.fn(),
    onModuleDestroy: jest.fn(),
    $queryRaw: jest.fn().mockResolvedValue([{ total: BigInt(0) }]),
    user: {
      findUnique: jest.fn().mockResolvedValue({
        id: OWNER_ID,
        email: 'owner@nk8.test',
        firstName: 'Olivia',
        lastName: 'Owner',
        role: UserRole.BUSINESS_OWNER,
        isActive: true,
        passwordChangedAt: null,
      }),
    },
    business: {
      findUnique: jest.fn().mockResolvedValue({
        id: BIZ_ID,
        ownerId: OWNER_ID,
        status: 'ACTIVE',
        timezone: 'America/Chicago',
      }),
    },
    service: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
    },
    businessBlockedTime: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
    },
    booking: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
    },
    review: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
    },
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>({ bodyParser: false });
    configureApp(app);

    const jwt = app.get(JwtService);
    ownerToken = await jwt.signAsync(
      { sub: OWNER_ID, email: 'owner@nk8.test', role: UserRole.BUSINESS_OWNER },
      { secret: process.env.JWT_SECRET ?? 'test-only-jwt-secret-min-32-chars-ok' },
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves same-origin Swagger global search JS & CSS assets with CSP safety', async () => {
    const js = await request(app.getHttpServer())
      .get('/api/docs/swagger-global-search.js')
      .expect(200);
    expect(js.headers['content-type']).toMatch(/javascript/);
    expect(js.text).toContain('nk-swagger-search-input');
    expect(js.text).toContain('/api/docs-json');

    const css = await request(app.getHttpServer())
      .get('/api/docs/swagger-global-search.css')
      .expect(200);
    expect(css.headers['content-type']).toMatch(/css/);
    expect(css.text).toContain('.nk-swagger-search');

    const html = await request(app.getHttpServer()).get('/api/docs/').expect(200);
    expect(html.text).toContain('/api/docs/swagger-global-search.js');
    expect(html.text).toContain('/api/docs/swagger-global-search.css');
  });

  it('passes OpenAPI JSON audit: unique operationIds, tags, summaries, Bearer auth vs public webhook', async () => {
    const res = await request(app.getHttpServer()).get('/api/docs-json').expect(200);
    const paths = res.body.paths as Record<string, Record<string, { operationId?: string; tags?: string[]; summary?: string; security?: unknown[] }>>;
    const seenOperationIds = new Set<string>();
    const httpMethods = ['get', 'post', 'put', 'patch', 'delete'];

    for (const [pathKey, methods] of Object.entries(paths)) {
      for (const method of httpMethods) {
        const op = methods[method];
        if (!op) continue;
        expect(op.operationId).toBeTruthy();
        expect(seenOperationIds.has(op.operationId as string)).toBe(false);
        seenOperationIds.add(op.operationId as string);
        expect(Array.isArray(op.tags) && op.tags.length > 0).toBe(true);
        expect(typeof op.summary === 'string' && op.summary.length > 0).toBe(true);

        if (pathKey === '/api/v1/webhooks/stripe') {
          expect(op.security).toBeUndefined();
        }
      }
    }

    expect(seenOperationIds.size).toBeGreaterThanOrEqual(45);
    expect(res.body.components.securitySchemes).toHaveProperty('bearerAuth');
    expect(res.body.components.securitySchemes).not.toHaveProperty('cookieAuth');
  });

  it('enforces standardized ADR-17 pagination & rejects invalid page/limit/sort params', async () => {
    // Owner services paginated response
    const svcRes = await request(app.getHttpServer())
      .get('/api/v1/owner/services?page=1&limit=20&search=facial&sortBy=price&sortOrder=asc')
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    expect(svcRes.body.data).toEqual({
      items: [],
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
    });

    // Owner blocked times paginated response
    const blkRes = await request(app.getHttpServer())
      .get('/api/v1/owner/availability/blocked-times?page=1&limit=10&search=holiday&sortBy=startAt&sortOrder=asc')
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    expect(blkRes.body.data).toEqual({
      items: [],
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 0,
    });

    // Invalid limit (> 100), zero page, invalid sortBy, invalid sortOrder, SQLi sortBy -> 400
    await request(app.getHttpServer())
      .get('/api/v1/owner/services?limit=101')
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/v1/owner/services?page=0')
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/v1/owner/services?sortBy=id;DROP%20TABLE%20users;--')
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/v1/owner/bookings?sortOrder=sideways')
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(400);
    await request(app.getHttpServer())
      .get(`/api/v1/businesses?limit=101`)
      .expect(400);
    await request(app.getHttpServer())
      .get(`/api/v1/businesses?sort=invalid`)
      .expect(400);
    await request(app.getHttpServer())
      .get(`/api/v1/businesses?search=${'a'.repeat(101)}`)
      .expect(400);
  });
});
