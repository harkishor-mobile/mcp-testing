import { Controller, Post, Req } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { Public } from '../../src/common/decorators/public.decorator';
import { SkipCsrf } from '../../src/common/decorators/skip-csrf.decorator';
import { configureApp, type RawBodyRequest } from '../../src/main.config';

@Controller('__test-probe')
class RawBodyProbeController {
  @Post('raw')
  @Public()
  @SkipCsrf()
  echoRaw(@Req() req: RawBodyRequest): { hasRawBody: boolean; rawLength: number } {
    return {
      hasRawBody: Buffer.isBuffer(req.rawBody),
      rawLength: req.rawBody?.length ?? 0,
    };
  }
}

describe('NearKart Backend Runtime Hardening (e2e)', () => {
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
      COOKIE_SECURE: 'false',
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

  it('GET /api/v1/health returns 200 with test stripeMode and security headers', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);

    expect(res.body).toMatchObject({
      status: 'ok',
      service: 'nearkart-backend',
      environment: 'test',
      stripeMode: 'test',
      database: 'unconfigured',
    });
    expect(typeof res.body.timestamp).toBe('string');
    expect(res.headers['x-request-id']).toBeDefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('GET /api/v1/health bypasses global throttling (@SkipThrottle)', async () => {
    for (let i = 0; i < 65; i += 1) {
      await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    }
  });

  it('serves Swagger UI at /api/docs and OpenAPI JSON at /api/docs-json', async () => {
    await request(app.getHttpServer()).get('/api/docs/').expect(200);

    const specRes = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);

    expect(specRes.body.info.title).toBe('NearKart API');
    expect(specRes.body.paths['/api/v1/health']).toBeDefined();
  });

  it('captures raw request body Buffer for webhook verification', async () => {
    const payload = JSON.stringify({ id: 'evt_test_123', type: 'ping' });
    const res = await request(app.getHttpServer())
      .post('/api/v1/__test-probe/raw')
      .set('Content-Type', 'application/json')
      .send(payload)
      .expect(201);

    expect(res.body).toEqual({
      hasRawBody: true,
      rawLength: Buffer.byteLength(payload),
    });
  });

  it('returns normalized 413 for JSON payloads exceeding 1 MB', async () => {
    const oversized = { data: 'a'.repeat(1_100_000) };
    const res = await request(app.getHttpServer())
      .post('/api/v1/__test-probe/raw')
      .set('Content-Type', 'application/json')
      .send(oversized)
      .expect(413);

    expect(res.body).toMatchObject({
      statusCode: 413,
      error: 'Payload Too Large',
    });
  });

  it('returns normalized 400 for malformed JSON payloads', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/__test-probe/raw')
      .set('Content-Type', 'application/json')
      .send('{bad-json')
      .expect(400);

    expect(res.body).toMatchObject({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Malformed JSON request body.',
    });
  });

  it('enforces ALLOWED_ORIGINS CORS header', async () => {
    const allowed = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:3000')
      .expect(200);
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:3000');

    const denied = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('Origin', 'https://untrusted.example')
      .expect(200);
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });
});
