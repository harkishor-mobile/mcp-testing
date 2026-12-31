import { Controller, Get } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import { AuthTokenType, UserRole } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { Roles } from '../../src/common/decorators/roles.decorator';
import { configureApp } from '../../src/main.config';
import { PrismaService } from '../../src/prisma/prisma.service';

@Controller('__rbac-probe')
class RbacProbeController {
  @Roles(UserRole.BUSINESS_OWNER)
  @Get('owner-only')
  ownerOnly(): { ok: boolean } {
    return { ok: true };
  }
}

interface FakeUser {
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
}

interface FakeSession {
  id: string;
  userId: string;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  revokedReason: string | null;
  replacedBySessionId: string | null;
  userAgent: string | null;
  ipAddress: string | null;
}

interface FakeToken {
  id: string;
  userId: string;
  type: AuthTokenType;
  tokenHash: string;
  attempts: number;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

function buildInMemoryPrisma() {
  let seq = 1;
  const id = (p: string) => `${p}-${seq++}`;
  const users: FakeUser[] = [];
  const sessions: FakeSession[] = [];
  const tokens: FakeToken[] = [];

  const client = {
    $connect: jest.fn().mockResolvedValue(undefined),
    $disconnect: jest.fn().mockResolvedValue(undefined),
    $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    user: {
      findUnique: jest.fn(
        async (args: { where: { id?: string; email?: string } }) => {
          const u = users.find((x) =>
            args.where.id ? x.id === args.where.id : x.email === args.where.email,
          );
          return u ? { ...u } : null;
        },
      ),
      create: jest.fn(async (args: { data: Partial<FakeUser> }) => {
        const u: FakeUser = {
          id: id('u'),
          email: args.data.email ?? '',
          passwordHash: args.data.passwordHash ?? '',
          firstName: args.data.firstName ?? '',
          lastName: args.data.lastName ?? '',
          phone: null,
          role: args.data.role ?? UserRole.CUSTOMER,
          avatarUrl: null,
          emailVerified: args.data.emailVerified ?? false,
          isActive: args.data.isActive ?? true,
          passwordChangedAt: null,
          createdAt: new Date(),
          business: null,
        };
        users.push(u);
        return { ...u };
      }),
      update: jest.fn(async (args: { where: { id: string }; data: Partial<FakeUser> }) => {
        const u = users.find((x) => x.id === args.where.id);
        if (!u) throw new Error('missing user');
        Object.assign(u, args.data);
        return { ...u };
      }),
    },
    refreshSession: {
      create: jest.fn(async (args: { data: Partial<FakeSession> }) => {
        const s: FakeSession = {
          id: id('s'),
          userId: args.data.userId ?? '',
          familyId: args.data.familyId ?? '',
          tokenHash: args.data.tokenHash ?? '',
          expiresAt: args.data.expiresAt ?? new Date(),
          revokedAt: null,
          revokedReason: null,
          replacedBySessionId: null,
          userAgent: args.data.userAgent ?? null,
          ipAddress: args.data.ipAddress ?? null,
        };
        sessions.push(s);
        return { ...s };
      }),
      findUnique: jest.fn(
        async (args: { where: { tokenHash: string }; include?: { user?: unknown } }) => {
          const s = sessions.find((x) => x.tokenHash === args.where.tokenHash);
          if (!s) return null;
          if (args.include?.user) {
            const u = users.find((x) => x.id === s.userId);
            return { ...s, user: u ? { ...u } : null };
          }
          return { ...s };
        },
      ),
      update: jest.fn(async (args: { where: { id: string }; data: Partial<FakeSession> }) => {
        const s = sessions.find((x) => x.id === args.where.id);
        if (!s) throw new Error('missing session');
        Object.assign(s, args.data);
        return { ...s };
      }),
      updateMany: jest.fn(
        async (args: {
          where: {
            userId?: string;
            familyId?: string | { not: string };
            revokedAt?: null;
          };
          data: Partial<FakeSession>;
        }) => {
          let count = 0;
          for (const s of sessions) {
            if (args.where.userId && s.userId !== args.where.userId) continue;
            if (args.where.revokedAt === null && s.revokedAt !== null) continue;
            if (typeof args.where.familyId === 'string') {
              if (s.familyId !== args.where.familyId) continue;
            } else if (args.where.familyId && 'not' in args.where.familyId) {
              if (s.familyId === args.where.familyId.not) continue;
            }
            Object.assign(s, args.data);
            count += 1;
          }
          return { count };
        },
      ),
    },
    authToken: {
      create: jest.fn(async (args: { data: Partial<FakeToken> }) => {
        const t: FakeToken = {
          id: id('t'),
          userId: args.data.userId ?? '',
          type: args.data.type ?? AuthTokenType.EMAIL_VERIFICATION,
          tokenHash: args.data.tokenHash ?? '',
          attempts: args.data.attempts ?? 0,
          expiresAt: args.data.expiresAt ?? new Date(),
          usedAt: null,
          createdAt: new Date(),
        };
        tokens.push(t);
        return { ...t };
      }),
      findFirst: jest.fn(
        async (args: { where: { userId?: string; type?: AuthTokenType; usedAt?: null } }) => {
          const matches = tokens
            .filter((t) => {
              if (args.where.userId && t.userId !== args.where.userId) return false;
              if (args.where.type && t.type !== args.where.type) return false;
              if (args.where.usedAt === null && t.usedAt !== null) return false;
              return true;
            })
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
          return matches[0] ? { ...matches[0] } : null;
        },
      ),
      findUnique: jest.fn(
        async (args: { where: { tokenHash: string }; include?: { user?: unknown } }) => {
          const t = tokens.find((x) => x.tokenHash === args.where.tokenHash);
          if (!t) return null;
          if (args.include?.user) {
            const u = users.find((x) => x.id === t.userId);
            return { ...t, user: u ? { ...u } : null };
          }
          return { ...t };
        },
      ),
      update: jest.fn(async (args: { where: { id: string }; data: Partial<FakeToken> }) => {
        const t = tokens.find((x) => x.id === args.where.id);
        if (!t) throw new Error('missing token');
        Object.assign(t, args.data);
        return { ...t };
      }),
      updateMany: jest.fn(
        async (args: {
          where: { userId?: string; type?: AuthTokenType; usedAt?: null };
          data: Partial<FakeToken>;
        }) => {
          let count = 0;
          for (const t of tokens) {
            if (args.where.userId && t.userId !== args.where.userId) continue;
            if (args.where.type && t.type !== args.where.type) continue;
            if (args.where.usedAt === null && t.usedAt !== null) continue;
            Object.assign(t, args.data);
            count += 1;
          }
          return { count };
        },
      ),
    },
    notificationLog: {
      upsert: jest.fn().mockResolvedValue({}),
    },
    $transaction: jest.fn(),
  };
  client.$transaction.mockImplementation(async (arg: unknown) => {
    if (typeof arg === 'function') {
      return (arg as (tx: typeof client) => Promise<unknown>)(client);
    }
    return Promise.all(arg as Promise<unknown>[]);
  });

  return { client, users, sessions, tokens };
}

function getSetCookies(res: request.Response): string[] {
  const raw = res.headers['set-cookie'];
  if (!raw) return [];
  return Array.isArray(raw) ? raw : [raw];
}

function cookiePair(setCookies: string[], name: string): string {
  const match = setCookies.find((c) => c.startsWith(`${name}=`));
  if (!match) {
    throw new Error(`Missing Set-Cookie for ${name}`);
  }
  return match.split(';')[0];
}

describe('NearKart Auth & Users (e2e)', () => {
  const ORIGIN = 'http://localhost:3000';
  let app: NestExpressApplication;
  let store: ReturnType<typeof buildInMemoryPrisma>;

  beforeAll(async () => {
    store = buildInMemoryPrisma();
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [RbacProbeController],
    })
      .overrideProvider(PrismaService)
      .useValue(store.client)
      .compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>({
      bodyParser: false,
    });
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('rejects unauthenticated access to protected endpoints', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
    await request(app.getHttpServer()).get('/api/v1/users/me').expect(401);
  });

  it('rejects self-registration as ADMIN and missing Origin (CSRF)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'evil@example.com',
        password: 'StrongPassword1!',
        firstName: 'Evil',
        lastName: 'Admin',
        role: 'CUSTOMER',
      })
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set('Origin', ORIGIN)
      .send({
        email: 'evil@example.com',
        password: 'StrongPassword1!',
        firstName: 'Evil',
        lastName: 'Admin',
        role: 'ADMIN',
      })
      .expect(400);
  });

  it('completes full register -> verify -> me -> profile update -> RBAC -> refresh/reuse -> logout flow', async () => {
    // 1. Register CUSTOMER
    const regRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set('Origin', ORIGIN)
      .send({
        email: 'customer@example.com',
        password: 'StrongPassword1!',
        firstName: 'Alice',
        lastName: 'Austin',
        role: 'CUSTOMER',
      })
      .expect(201);

    expect(regRes.body).toMatchObject({
      email: 'customer@example.com',
      role: 'CUSTOMER',
      emailVerified: false,
      hasBusiness: false,
    });

    const regCookies = getSetCookies(regRes);
    const refreshHeader = regCookies.find((c) => c.startsWith('nk_refresh=')) ?? '';
    expect(refreshHeader).toContain('HttpOnly');
    expect(refreshHeader).toContain('SameSite=Lax');
    expect(refreshHeader).toContain('Path=/api/v1/auth');

    const accessCookie1 = cookiePair(regCookies, 'nk_access');
    const refreshCookie1 = cookiePair(regCookies, 'nk_refresh');

    // 2. Duplicate registration rejected
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set('Origin', ORIGIN)
      .send({
        email: 'customer@example.com',
        password: 'StrongPassword1!',
        firstName: 'Alice',
        lastName: 'Austin',
        role: 'CUSTOMER',
      })
      .expect(409);

    // 3. Verify email with dev static OTP 123456
    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-email')
      .set('Origin', ORIGIN)
      .send({ email: 'customer@example.com', otp: '123456' })
      .expect(200);

    // 4. GET /auth/me confirms emailVerified = true
    const meRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Cookie', [accessCookie1])
      .expect(200);
    expect(meRes.body.emailVerified).toBe(true);

    // 5. Privilege escalation rejected on PATCH /users/me (forbidNonWhitelisted)
    await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Origin', ORIGIN)
      .set('Cookie', [accessCookie1])
      .send({ firstName: 'Alicia', role: 'ADMIN' })
      .expect(400);

    // 6. Valid profile update succeeds
    const patchRes = await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Origin', ORIGIN)
      .set('Cookie', [accessCookie1])
      .send({ firstName: 'Alicia', phone: '+15125550199' })
      .expect(200);
    expect(patchRes.body).toMatchObject({ firstName: 'Alicia', phone: '+15125550199' });

    // 7. RBAC: CUSTOMER denied BUSINESS_OWNER probe
    await request(app.getHttpServer())
      .get('/api/v1/__rbac-probe/owner-only')
      .set('Cookie', [accessCookie1])
      .expect(403);

    // 8. Refresh rotation works and reuse revokes family
    const refRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Origin', ORIGIN)
      .set('Cookie', [refreshCookie1])
      .expect(200);
    const refreshCookie2 = cookiePair(getSetCookies(refRes), 'nk_refresh');
    expect(refreshCookie2).not.toBe(refreshCookie1);

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Origin', ORIGIN)
      .set('Cookie', [refreshCookie1])
      .expect(401);

    // Now even the rotated token is revoked due to family compromise.
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Origin', ORIGIN)
      .set('Cookie', [refreshCookie2])
      .expect(401);

    // 9. @Public() logout works even without/with expired nk_access
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Origin', ORIGIN)
      .send({ email: 'customer@example.com', password: 'StrongPassword1!' })
      .expect(200);
    const loginRefresh = cookiePair(getSetCookies(loginRes), 'nk_refresh');

    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Origin', ORIGIN)
      .set('Cookie', ['nk_access=expired.jwt.value', loginRefresh])
      .expect(200);

    // Logged-out refresh token is rejected
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Origin', ORIGIN)
      .set('Cookie', [loginRefresh])
      .expect(401);
  });

  it('allows BUSINESS_OWNER on owner-only route and blocks deactivated users', async () => {
    const reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set('Origin', ORIGIN)
      .send({
        email: 'owner@example.com',
        password: 'StrongPassword1!',
        firstName: 'Sam',
        lastName: 'Spa',
        role: 'BUSINESS_OWNER',
      })
      .expect(201);

    const ownerAccess = cookiePair(getSetCookies(reg), 'nk_access');
    await request(app.getHttpServer())
      .get('/api/v1/__rbac-probe/owner-only')
      .set('Cookie', [ownerAccess])
      .expect(200);

    // Deactivate user in DB -> immediate 401 on subsequent request
    const owner = store.users.find((u) => u.email === 'owner@example.com')!;
    owner.isActive = false;

    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Cookie', [ownerAccess])
      .expect(401);
  });
});
