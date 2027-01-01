import { JwtService } from '@nestjs/jwt';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import { DevicePlatform, UserRole } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/main.config';
import { FirebaseAdminService } from '../../src/modules/notifications/firebase-admin.service';
import { PrismaService } from '../../src/prisma/prisma.service';

const CUST_ID = 'f1100000-0000-4000-8000-000000000001';
const OWNER_ID = 'f1100000-0000-4000-8000-000000000002';

interface StoredToken {
  id: string;
  userId: string;
  token: string;
  platform: DevicePlatform;
  deviceName: string | null;
  userAgent: string | null;
  isActive: boolean;
  lastSeenAt: Date;
  lastUsedAt: Date | null;
  deactivatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

describe('Push Notifications & Device Tokens NK-17 (e2e)', () => {
  let app: NestExpressApplication;
  let customerToken: string;
  let ownerToken: string;

  const users = new Map<
    string,
    { id: string; email: string; role: UserRole; isActive: boolean; pushNotificationsEnabled: boolean }
  >();
  const tokens: StoredToken[] = [];

  const mockPrisma = {
    onModuleInit: jest.fn(),
    onModuleDestroy: jest.fn(),
    $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    user: {
      findUnique: jest.fn().mockImplementation(async ({ where }: { where: { id: string } }) =>
        users.get(where.id) ?? null,
      ),
      update: jest.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: { pushNotificationsEnabled: boolean } }) => {
        const u = users.get(where.id);
        if (u) {
          u.pushNotificationsEnabled = data.pushNotificationsEnabled;
        }
        return { pushNotificationsEnabled: u?.pushNotificationsEnabled ?? false };
      }),
    },
    deviceToken: {
      upsert: jest.fn().mockImplementation(async ({ where, create, update }: {
        where: { token: string };
        create: Omit<StoredToken, 'id' | 'lastUsedAt' | 'createdAt' | 'updatedAt'>;
        update: Partial<StoredToken>;
      }) => {
        const existing = tokens.find((t) => t.token === where.token);
        if (existing) {
          Object.assign(existing, update, { updatedAt: new Date() });
          return existing;
        }
        const now = new Date();
        const created: StoredToken = {
          id: `f1200000-0000-4000-8000-00000000000${tokens.length + 1}`,
          ...create,
          lastUsedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        tokens.push(created);
        return created;
      }),
      updateMany: jest.fn().mockImplementation(async ({ where, data }: {
        where: { id?: string; token?: string; userId?: string; isActive?: boolean };
        data: Partial<StoredToken>;
      }) => {
        let count = 0;
        for (const t of tokens) {
          if (where.id && t.id !== where.id) continue;
          if (where.token && t.token !== where.token) continue;
          if (where.userId && t.userId !== where.userId) continue;
          if (where.isActive !== undefined && t.isActive !== where.isActive) continue;
          Object.assign(t, data);
          count += 1;
        }
        return { count };
      }),
      findMany: jest.fn().mockImplementation(async ({ where }: { where: { userId: string; isActive: boolean } }) =>
        tokens.filter((t) => t.userId === where.userId && t.isActive === where.isActive),
      ),
    },
  };

  beforeAll(async () => {
    users.set(CUST_ID, {
      id: CUST_ID,
      email: 'cust@nearkart.test',
      role: UserRole.CUSTOMER,
      isActive: true,
      pushNotificationsEnabled: true,
    });
    users.set(OWNER_ID, {
      id: OWNER_ID,
      email: 'owner@nearkart.test',
      role: UserRole.BUSINESS_OWNER,
      isActive: true,
      pushNotificationsEnabled: true,
    });

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .overrideProvider(FirebaseAdminService)
      .useValue({
        onModuleInit: jest.fn(),
        isEnabled: jest.fn().mockReturnValue(true),
        getProjectId: jest.fn().mockReturnValue('nearkart-test'),
        sendEachForMulticast: jest.fn().mockResolvedValue({ successCount: 1, failureCount: 0, responses: [] }),
      })
      .compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>({ bodyParser: false });
    configureApp(app);

    const jwt = app.get(JwtService);
    const jwtSecret = process.env.JWT_SECRET ?? 'test-only-jwt-secret-min-32-chars-ok';
    customerToken = await jwt.signAsync(
      { sub: CUST_ID, email: 'cust@nearkart.test', role: UserRole.CUSTOMER },
      { secret: jwtSecret },
    );
    ownerToken = await jwt.signAsync(
      { sub: OWNER_ID, email: 'owner@nearkart.test', role: UserRole.BUSINESS_OWNER },
      { secret: jwtSecret },
    );

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    tokens.length = 0;
    const cust = users.get(CUST_ID);
    if (cust) cust.pushNotificationsEnabled = true;
  });

  it('rejects unauthenticated requests with ADR-17 401 envelope', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/notifications/devices')
      .send({ token: 'some-valid-length-token-123456', platform: 'WEB' })
      .expect(401);
    expect(res.body.success).toBe(false);
    expect(res.body.status).toBe(401);
  });

  it('registers, validates, isolates cross-user removal, and updates push preferences', async () => {
    // Rejects invalid token payload
    await request(app.getHttpServer())
      .post('/api/v1/notifications/devices')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ token: 'too short', platform: 'WEB' })
      .expect(400);

    const custFcm = 'customer-fcm-token-abcdefghijklmnopqrstuvwxyz-1111';
    const ownerFcm = 'owner-fcm-token-abcdefghijklmnopqrstuvwxyz-2222';

    const regCust = await request(app.getHttpServer())
      .post('/api/v1/notifications/devices')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ token: custFcm, platform: 'WEB', deviceName: 'Chrome Mac' })
      .expect(200);
    expect(regCust.body.success).toBe(true);
    expect(regCust.body.data.tokenSuffix).toBe('1111');
    expect(regCust.body.data.token).toBeUndefined();

    const regOwner = await request(app.getHttpServer())
      .post('/api/v1/notifications/devices')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ token: ownerFcm, platform: 'ANDROID', deviceName: 'Pixel' })
      .expect(200);
    expect(regOwner.body.data.platform).toBe('ANDROID');

    // Cross-user token removal blocked safely
    const crossRemove = await request(app.getHttpServer())
      .delete(`/api/v1/notifications/devices/${regOwner.body.data.id}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    expect(crossRemove.body.data.removed).toBe(false);

    // Owner token still active
    const ownerStatus = await request(app.getHttpServer())
      .get('/api/v1/notifications/status')
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    expect(ownerStatus.body.data.activeDeviceCount).toBe(1);
    expect(ownerStatus.body.data.devices[0].token).toBeUndefined();

    // Update customer preference
    const pref = await request(app.getHttpServer())
      .patch('/api/v1/notifications/preferences')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ pushNotificationsEnabled: false })
      .expect(200);
    expect(pref.body.data.pushNotificationsEnabled).toBe(false);

    // Customer removes own token
    const ownRemove = await request(app.getHttpServer())
      .delete('/api/v1/notifications/devices')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ token: custFcm })
      .expect(200);
    expect(ownRemove.body.data.removed).toBe(true);
  });
});
