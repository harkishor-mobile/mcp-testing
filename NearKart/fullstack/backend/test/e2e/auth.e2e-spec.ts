import { Controller, Get } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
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
      findUnique: jest.fn(async (args: { where: { id?: string; email?: string } }) => {
        const u = users.find((x) =>
          args.where.id ? x.id === args.where.id : x.email === args.where.email,
        );
        return u ? { ...u } : null;
      }),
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
          id: args.data.id ?? id('s'),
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
            id?: string;
            userId?: string;
            familyId?: string | { not: string };
            revokedAt?: null;
            replacedBySessionId?: null;
          };
          data: Partial<FakeSession>;
        }) => {
          let count = 0;
          for (const s of sessions) {
            if (args.where.id && s.id !== args.where.id) continue;
            if (args.where.replacedBySessionId === null && s.replacedBySessionId !== null) continue;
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
      deleteMany: jest.fn(async () => ({ count: 0 })),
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

describe('NearKart Auth & Users — ADR-17 & ADR-18 Bearer JSON (e2e)', () => {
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

  it('rejects unauthenticated access with unified ADR-17 401 envelope', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
    expect(res.body).toMatchObject({
      success: false,
      status: 401,
    });
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('returns structured validation errors[] on invalid registration & blocks ADMIN role', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'not-an-email',
        password: 'StrongPassword1!',
        firstName: 'Evil',
        lastName: 'Admin',
        role: 'ADMIN',
      })
      .expect(400);

    expect(res.body).toMatchObject({
      success: false,
      status: 400,
      message: 'Validation failed.',
    });
    expect(Array.isArray(res.body.errors)).toBe(true);
    const fields = (res.body.errors as Array<{ field: string }>).map((e) => e.field);
    expect(fields).toContain('email');
    expect(fields).toContain('role');
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('completes full JSON Bearer auth lifecycle with ZERO Set-Cookie headers', async () => {
    // 1. Register returns 201 envelope with accessToken + refreshToken + user (NO Set-Cookie)
    const regRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'customer@example.com',
        password: 'StrongPassword1!',
        firstName: 'Alice',
        lastName: 'Austin',
        role: 'CUSTOMER',
      })
      .expect(201);

    expect(regRes.headers['set-cookie']).toBeUndefined();
    expect(regRes.body).toMatchObject({
      success: true,
      message: 'Registration successful.',
      status: 201,
      data: {
        tokenType: 'Bearer',
        expiresIn: 900,
        user: {
          email: 'customer@example.com',
          role: 'CUSTOMER',
          emailVerified: false,
          hasBusiness: false,
        },
      },
    });
    const accessToken1: string = regRes.body.data.accessToken;
    const refreshToken1: string = regRes.body.data.refreshToken;
    expect(typeof accessToken1).toBe('string');
    expect(typeof refreshToken1).toBe('string');

    // 2. Duplicate registration returns 409 unified envelope
    const dupRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'customer@example.com',
        password: 'StrongPassword1!',
        firstName: 'Alice',
        lastName: 'Austin',
        role: 'CUSTOMER',
      })
      .expect(409);
    expect(dupRes.body).toMatchObject({ success: false, status: 409 });

    // 3. Cookie-only authentication is strictly REJECTED even with valid JWT value
    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Cookie', [`nk_access=${accessToken1}`])
      .expect(401);

    // 4. Outbound email delivery is deferred (EMAIL_DELIVERY_ENABLED=false by default):
    //    - emailVerified stays false
    //    - OTP cannot be bypassed
    //    - resend-verification and forgot-password return honest 503 (non-enumerating)
    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-email')
      .send({ email: 'customer@example.com', otp: '123456' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/auth/resend-verification')
      .set('Authorization', `Bearer ${accessToken1}`)
      .expect(503);

    await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'customer@example.com' })
      .expect(503);

    await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'nobody@example.com' })
      .expect(503);

    // verify-reset-otp rejects invalid codes and validates 6-digit format
    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-reset-otp')
      .send({ email: 'customer@example.com', otp: '12ab56' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-reset-otp')
      .send({ email: 'customer@example.com', otp: '004291' })
      .expect(400);

    // 5. Bearer GET /auth/me succeeds and preserves unverified status
    const meRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken1}`)
      .expect(200);
    expect(meRes.body).toMatchObject({
      success: true,
      status: 200,
      data: { emailVerified: false },
    });

    // 6. Privilege escalation rejected on PATCH /users/me
    const escRes = await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken1}`)
      .send({ firstName: 'Alicia', role: 'ADMIN' })
      .expect(400);
    expect(escRes.body).toMatchObject({ success: false, status: 400 });

    // 7. Valid profile update succeeds
    const patchRes = await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken1}`)
      .send({ firstName: 'Alicia', phone: '+15125550199' })
      .expect(200);
    expect(patchRes.body.data).toMatchObject({
      firstName: 'Alicia',
      phone: '+15125550199',
    });

    // 8. RBAC: CUSTOMER denied BUSINESS_OWNER route
    await request(app.getHttpServer())
      .get('/api/v1/__rbac-probe/owner-only')
      .set('Authorization', `Bearer ${accessToken1}`)
      .expect(403);

    // 9. Refresh rotates tokens via JSON body (NO Set-Cookie)
    const refRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: refreshToken1 })
      .expect(200);
    expect(refRes.headers['set-cookie']).toBeUndefined();
    expect(refRes.body).toMatchObject({
      success: true,
      message: 'Token refreshed successfully.',
      status: 200,
      data: { tokenType: 'Bearer', expiresIn: 900 },
    });
    const refreshToken2: string = refRes.body.data.refreshToken;
    expect(refreshToken2).not.toBe(refreshToken1);

    // 10. Reusing old refresh token triggers family revocation
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: refreshToken1 })
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: refreshToken2 })
      .expect(401);

    // 11. Login returns unified JSON envelope with both tokens and NO Set-Cookie
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'customer@example.com', password: 'StrongPassword1!' })
      .expect(200);
    expect(loginRes.headers['set-cookie']).toBeUndefined();
    expect(loginRes.body).toMatchObject({
      success: true,
      message: 'Login successful.',
      status: 200,
      data: {
        tokenType: 'Bearer',
        expiresIn: 900,
        user: { email: 'customer@example.com' },
      },
    });
    const loginRefresh: string = loginRes.body.data.refreshToken;

    // 12. @Public() logout works even with expired access JWT via JSON body
    const outRes = await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', 'Bearer expired.jwt.value')
      .send({ refreshToken: loginRefresh })
      .expect(200);
    expect(outRes.headers['set-cookie']).toBeUndefined();
    expect(outRes.body).toMatchObject({ success: true, status: 200 });

    // Logged-out refresh token is rejected
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: loginRefresh })
      .expect(401);
  });

  it('renews an expired access token once and revokes the family on parallel token reuse', async () => {
    const server = app.getHttpServer();
    const regRes = await request(server)
      .post('/api/v1/auth/register')
      .send({
        email: 'renew@example.com',
        password: 'StrongPassword1!',
        firstName: 'Rae',
        lastName: 'Cole',
        role: 'CUSTOMER',
      })
      .expect(201);
    const { refreshToken, user } = regRes.body.data as {
      refreshToken: string;
      user: { id: string; email: string; role: UserRole };
    };

    const expiredAccess = await new JwtService({}).signAsync(
      { sub: user.id, email: user.email, role: user.role },
      { secret: process.env.JWT_SECRET, expiresIn: -1 },
    );
    await request(server)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expiredAccess}`)
      .expect(401);

    const renewed = await request(server)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken })
      .expect(200);
    await request(server)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${renewed.body.data.accessToken}`)
      .expect(200);

    const current: string = renewed.body.data.refreshToken;
    const parallel = await Promise.all(
      [1, 2, 3].map(() =>
        request(server).post('/api/v1/auth/refresh').send({ refreshToken: current }),
      ),
    );
    expect(parallel.map((r) => r.status).sort()).toEqual([200, 401, 401]);

    const winner = parallel.find((r) => r.status === 200);
    await request(server)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: winner?.body.data.refreshToken })
      .expect(401);
  });

  it('allows BUSINESS_OWNER on owner-only route and blocks deactivated users', async () => {
    const reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'owner@example.com',
        password: 'StrongPassword1!',
        firstName: 'Sam',
        lastName: 'Spa',
        role: 'BUSINESS_OWNER',
      })
      .expect(201);

    const ownerAccess: string = reg.body.data.accessToken;
    await request(app.getHttpServer())
      .get('/api/v1/__rbac-probe/owner-only')
      .set('Authorization', `Bearer ${ownerAccess}`)
      .expect(200);

    const owner = store.users.find((u) => u.email === 'owner@example.com')!;
    owner.isActive = false;

    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${ownerAccess}`)
      .expect(401);
  });
});
