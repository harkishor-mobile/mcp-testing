import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/main.config';
import { GeoapifyService } from '../../src/modules/location/geoapify.service';
import { CloudinaryService } from '../../src/modules/uploads/cloudinary.service';
import { PrismaService } from '../../src/prisma/prisma.service';

function makePng(width = 100, height = 100): Buffer {
  const buf = Buffer.alloc(32);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write('IHDR', 12, 'ascii');
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}

describe('NearKart Integrations NK-4 (e2e)', () => {
  let app: NestExpressApplication;
  let userState: {
    id: string;
    email: string;
    passwordHash: string;
    firstName: string;
    lastName: string;
    phone: string | null;
    role: UserRole;
    avatarUrl: string | null;
    avatarPublicId: string | null;
    emailVerified: boolean;
    isActive: boolean;
    passwordChangedAt: Date | null;
    createdAt: Date;
    business: null;
  } | null = null;

  const sessions: Array<{
    id: string;
    userId: string;
    familyId: string;
    tokenHash: string;
    expiresAt: Date;
    revokedAt: Date | null;
    revokedReason: string | null;
    replacedBySessionId: string | null;
  }> = [];

  const mockCloudinary = {
    getOwnerPrefix: jest.fn((_p: string, id: string) => `nearkart/avatars/${id}/`),
    assertOwnershipPrefix: jest.fn((publicId: string, prefix: string) => {
      if (!publicId.startsWith(prefix)) {
        throw new Error('forbidden');
      }
    }),
    replaceImage: jest.fn(async (params: {
      upload: { buffer?: Buffer; mimeType?: string; ownerScopeId: string };
      persist: (u: { publicId: string; url: string; format: string; width: number; height: number; bytes: number }) => Promise<unknown>;
    }) => {
      const { validateImageBuffer } = await import(
        '../../src/modules/uploads/image-validation.util'
      );
      validateImageBuffer(params.upload.buffer, params.upload.mimeType, 4_194_304);
      const uploaded = {
        publicId: `nearkart/avatars/${params.upload.ownerScopeId}/avatar-1`,
        url: `https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_512,h_512/nearkart/avatars/${params.upload.ownerScopeId}/avatar-1`,
        format: 'png',
        width: 512,
        height: 512,
        bytes: params.upload.buffer?.length ?? 0,
      };
      const persisted = await params.persist(uploaded);
      return { uploaded, persisted };
    }),
    deleteAssetSafely: jest.fn().mockResolvedValue(undefined),
  };

  const mockGeoapify = {
    autocomplete: jest.fn().mockResolvedValue([
      {
        formattedAddress: '100 Congress Ave, Austin, TX 78701, United States',
        addressLine1: '100 Congress Ave',
        city: 'Austin',
        state: 'TX',
        postalCode: '78701',
        country: 'US',
        latitude: 30.263651,
        longitude: -97.744873,
        withinGreaterAustin: true,
      },
    ]),
    geocodeAddress: jest.fn().mockResolvedValue({
      formattedAddress: '100 Congress Ave, Austin, TX 78701, United States',
      addressLine1: '100 Congress Ave',
      city: 'Austin',
      state: 'TX',
      postalCode: '78701',
      country: 'US',
      latitude: 30.263651,
      longitude: -97.744873,
      withinGreaterAustin: true,
    }),
  };

  const mockPrisma = {
    $connect: jest.fn().mockResolvedValue(undefined),
    $disconnect: jest.fn().mockResolvedValue(undefined),
    $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    user: {
      findUnique: jest.fn(async (args: { where: { id?: string; email?: string } }) => {
        if (!userState) return null;
        if (args.where.id && args.where.id === userState.id) return { ...userState };
        if (args.where.email && args.where.email === userState.email) return { ...userState };
        return null;
      }),
      create: jest.fn(async (args: { data: Record<string, unknown> }) => {
        userState = {
          id: 'user-nk4',
          email: args.data.email as string,
          passwordHash: args.data.passwordHash as string,
          firstName: args.data.firstName as string,
          lastName: args.data.lastName as string,
          phone: null,
          role: args.data.role as UserRole,
          avatarUrl: null,
          avatarPublicId: null,
          emailVerified: false,
          isActive: true,
          passwordChangedAt: null,
          createdAt: new Date(),
          business: null,
        };
        return { ...userState };
      }),
      update: jest.fn(async (args: { data: Record<string, unknown> }) => {
        if (!userState) throw new Error('missing user');
        Object.assign(userState, args.data);
        return { ...userState };
      }),
    },
    refreshSession: {
      create: jest.fn(async (args: { data: Record<string, unknown> }) => {
        const s = {
          id: `s-${sessions.length + 1}`,
          userId: args.data.userId as string,
          familyId: args.data.familyId as string,
          tokenHash: args.data.tokenHash as string,
          expiresAt: args.data.expiresAt as Date,
          revokedAt: null,
          revokedReason: null,
          replacedBySessionId: null,
        };
        sessions.push(s);
        return s;
      }),
    },
    authToken: {
      deleteMany: jest.fn(async () => ({ count: 0 })),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      create: jest.fn().mockResolvedValue({ id: 'tok-1' }),
    },
    notificationLog: {
      findUnique: jest.fn().mockResolvedValue(null),
      upsert: jest.fn().mockResolvedValue({}),
    },
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .overrideProvider(CloudinaryService)
      .useValue(mockCloudinary)
      .overrideProvider(GeoapifyService)
      .useValue(mockGeoapify)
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

  it('validates Location endpoints (public autocomplete + Bearer geocode)', async () => {
    // Reject q < 3
    await request(app.getHttpServer())
      .get('/api/v1/location/autocomplete?q=ab')
      .expect(400);

    const ac = await request(app.getHttpServer())
      .get('/api/v1/location/autocomplete?q=Congress')
      .expect(200);
    expect(ac.body).toMatchObject({
      success: true,
      status: 200,
    });
    expect(ac.body.data[0].city).toBe('Austin');
    expect(JSON.stringify(ac.body)).not.toContain('apiKey');

    // Geocode requires Bearer auth
    await request(app.getHttpServer())
      .get('/api/v1/location/geocode?address=100+Congress+Ave+Austin')
      .expect(401);
  });

  it('handles authenticated avatar upload validation, replacement, and deletion', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/users/me/avatar')
      .attach('file', makePng(), { filename: 'avatar.png', contentType: 'image/png' })
      .expect(401);

    const reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'avatar@example.com',
        password: 'StrongPassword1!',
        firstName: 'Ava',
        lastName: 'Tar',
        role: 'CUSTOMER',
      })
      .expect(201);
    const token: string = reg.body.data.accessToken;

    // SVG rejected (400)
    await request(app.getHttpServer())
      .post('/api/v1/users/me/avatar')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('<svg></svg>'), {
        filename: 'evil.svg',
        contentType: 'image/svg+xml',
      })
      .expect(400);

    // Valid PNG uploaded (201)
    const uploadRes = await request(app.getHttpServer())
      .post('/api/v1/users/me/avatar')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', makePng(400, 400), {
        filename: 'avatar.png',
        contentType: 'image/png',
      })
      .expect(201);
    expect(uploadRes.body).toMatchObject({
      success: true,
      message: 'Avatar uploaded successfully.',
      status: 201,
    });
    expect(uploadRes.body.data.avatarUrl).toContain('f_auto,q_auto,w_512,h_512');

    // Oversized > 4 MB rejected (413)
    const tooBig = Buffer.concat([makePng(), Buffer.alloc(4_194_304)]);
    await request(app.getHttpServer())
      .post('/api/v1/users/me/avatar')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', tooBig, { filename: 'big.png', contentType: 'image/png' })
      .expect(413);

    // Authenticated geocode works
    const geo = await request(app.getHttpServer())
      .get('/api/v1/location/geocode?address=100+Congress+Ave+Austin')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(geo.body.data.withinGreaterAustin).toBe(true);

    // Delete avatar clears DB and calls destroy helper
    const del = await request(app.getHttpServer())
      .delete('/api/v1/users/me/avatar')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(del.body.data.avatarUrl).toBeNull();
    expect(mockCloudinary.deleteAssetSafely).toHaveBeenCalledTimes(1);
  });
});
