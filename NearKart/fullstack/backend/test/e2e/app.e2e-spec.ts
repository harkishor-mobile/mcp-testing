import { Controller, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { Public } from '../../src/common/decorators/public.decorator';
import { configureApp, type RawBodyRequest } from '../../src/main.config';

@Controller('__test-probe')
class RawBodyProbeController {
  @Post('raw')
  @Public()
  echoRaw(@Req() req: RawBodyRequest): { hasRawBody: boolean; rawLength: number } {
    return {
      hasRawBody: Buffer.isBuffer(req.rawBody),
      rawLength: req.rawBody?.length ?? 0,
    };
  }

  @Post('no-content')
  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  emptyNoContent(): void {
    // Intentionally empty to verify HTTP 204 returns zero bytes (ADR-17).
  }
}

describe('NearKart Backend Runtime Hardening & ADR-17 Envelope (e2e)', () => {
  let app: NestExpressApplication;
  const originalEnv = process.env;

  beforeAll(async () => {
    process.env = {
      ...originalEnv,
      NODE_ENV: 'test',
      PORT: '4000',
      API_PREFIX: 'api/v1',
      FRONTEND_URL: 'http://localhost:3000',
      ALLOWED_ORIGINS: 'http://localhost:3000',
      JWT_SECRET: 'test-only-jwt-secret-min-32-chars-ok',
      STRIPE_LIVE_MODE: 'false',
      STRIPE_SECRET_KEY: 'sk_test_e2e_placeholder',
      STRIPE_PUBLISHABLE_KEY: 'pk_test_e2e_placeholder',
      STRIPE_WEBHOOK_SECRET: 'whsec_e2e_placeholder',
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [RawBodyProbeController],
    }).compile();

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
    process.env = originalEnv;
  });

  it('GET /api/v1/health returns unified ADR-17 200 envelope and security headers', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);

    expect(res.body).toMatchObject({
      success: true,
      message: 'Service is healthy.',
      status: 200,
      data: {
        status: 'ok',
        service: 'nearkart-backend',
        environment: 'test',
        stripeMode: 'test',
        database: 'unconfigured',
      },
    });
    expect(typeof res.body.timestamp).toBe('string');
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(res.headers['x-request-id']).toBeDefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('GET /api/v1/health bypasses global throttling (@SkipThrottle)', async () => {
    for (let i = 0; i < 65; i += 1) {
      await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    }
  });

  it('serves Swagger UI at /api/docs with bearerAuth only (zero cookieAuth)', async () => {
    await request(app.getHttpServer()).get('/api/docs/').expect(200);

    const specRes = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);

    expect(specRes.body.info.title).toBe('NearKart API');
    expect(specRes.body.paths['/api/v1/health']).toBeDefined();
    expect(specRes.body.components?.securitySchemes?.bearerAuth).toBeDefined();
    expect(specRes.body.components?.securitySchemes?.nk_access).toBeUndefined();
  });

  it('captures raw request body Buffer for webhook verification', async () => {
    const payload = JSON.stringify({ id: 'evt_test_123', type: 'ping' });
    const res = await request(app.getHttpServer())
      .post('/api/v1/__test-probe/raw')
      .set('Content-Type', 'application/json')
      .send(payload)
      .expect(201);

    expect(res.body).toMatchObject({
      success: true,
      status: 201,
      data: {
        hasRawBody: true,
        rawLength: Buffer.byteLength(payload),
      },
    });
  });

  it('returns empty response body for HTTP 204 No Content (ADR-17)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/__test-probe/no-content')
      .expect(204);

    expect(res.text).toBe('');
    expect(res.body).toEqual({});
  });

  it('returns unified ADR-17 413 for JSON payloads exceeding 1 MB', async () => {
    const oversized = { data: 'a'.repeat(1_100_000) };
    const res = await request(app.getHttpServer())
      .post('/api/v1/__test-probe/raw')
      .set('Content-Type', 'application/json')
      .send(oversized)
      .expect(413);

    expect(res.body).toMatchObject({
      success: false,
      status: 413,
    });
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('returns unified ADR-17 400 for malformed JSON payloads', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/__test-probe/raw')
      .set('Content-Type', 'application/json')
      .send('{bad-json')
      .expect(400);

    expect(res.body).toMatchObject({
      success: false,
      status: 400,
      message: 'Malformed JSON request body.',
    });
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('enforces ALLOWED_ORIGINS CORS header with credentials=false', async () => {
    const allowed = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:3000')
      .expect(200);
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(allowed.headers['access-control-allow-credentials']).toBeUndefined();

    const denied = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('Origin', 'https://untrusted.example')
      .expect(200);
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });
});
