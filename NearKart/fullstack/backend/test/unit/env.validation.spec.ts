import { validateEnv } from '../../src/config/env.validation';

function baseTestEnv(): Record<string, unknown> {
  return {
    NODE_ENV: 'test',
    PORT: '4000',
    API_PREFIX: 'api/v1',
    FRONTEND_URL: 'http://localhost:3000',
    ALLOWED_ORIGINS: 'http://localhost:3000,http://localhost:3001',
    COOKIE_SECURE: 'false',
    STRIPE_LIVE_MODE: 'false',
    STRIPE_SECRET_KEY: 'sk_test_placeholder_key',
    STRIPE_PUBLISHABLE_KEY: 'pk_test_placeholder_key',
    STRIPE_WEBHOOK_SECRET: 'whsec_placeholder_secret',
  };
}

describe('validateEnv', () => {
  it('accepts a valid Stripe TEST-mode configuration', () => {
    const result = validateEnv(baseTestEnv());

    expect(result.NODE_ENV).toBe('test');
    expect(result.PORT).toBe(4000);
    expect(result.API_PREFIX).toBe('api/v1');
    expect(result.STRIPE_LIVE_MODE).toBe(false);
    expect(result.COOKIE_SECURE).toBe(false);
    expect(result.ALLOWED_ORIGINS_LIST).toEqual([
      'http://localhost:3000',
      'http://localhost:3001',
    ]);
    expect(result.MAX_IMAGE_UPLOAD_BYTES).toBe(4_194_304);
    expect(result.DEFAULT_TIMEZONE).toBe('America/Chicago');
    expect(result.DEFAULT_CURRENCY).toBe('USD');
  });

  it.each(['yes', '1', '0', 'TRUE', 'FALSE', '', undefined, true, false, 1])(
    'rejects non-strict STRIPE_LIVE_MODE value: %p',
    (invalidValue) => {
      expect(() =>
        validateEnv({
          ...baseTestEnv(),
          STRIPE_LIVE_MODE: invalidValue,
        }),
      ).toThrow(/STRIPE_LIVE_MODE/);
    },
  );

  it('rejects live Stripe keys when STRIPE_LIVE_MODE=false', () => {
    expect(() =>
      validateEnv({
        ...baseTestEnv(),
        STRIPE_SECRET_KEY: 'sk_live_should_fail',
      }),
    ).toThrow(/sk_test_/);

    expect(() =>
      validateEnv({
        ...baseTestEnv(),
        STRIPE_PUBLISHABLE_KEY: 'pk_live_should_fail',
      }),
    ).toThrow(/pk_test_/);
  });

  it('refuses to fall back when STRIPE_LIVE_MODE=true has test keys', () => {
    expect(() =>
      validateEnv({
        ...baseTestEnv(),
        STRIPE_LIVE_MODE: 'true',
      }),
    ).toThrow(/sk_live_/);
  });

  it('fails closed when STRIPE_LIVE_MODE=true even with live key prefixes', () => {
    expect(() =>
      validateEnv({
        ...baseTestEnv(),
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/nearkart',
        DIRECT_URL: 'postgresql://user:pass@localhost:5432/nearkart',
        JWT_SECRET: 'test-only-jwt-secret-min-16-chars',
        COOKIE_SECURE: 'true',
        STRIPE_LIVE_MODE: 'true',
        STRIPE_SECRET_KEY: 'sk_live_placeholder_key',
        STRIPE_PUBLISHABLE_KEY: 'pk_live_placeholder_key',
      }),
    ).toThrow(/not authorized/i);
  });

  it('rejects invalid STRIPE_WEBHOOK_SECRET prefix', () => {
    expect(() =>
      validateEnv({
        ...baseTestEnv(),
        STRIPE_WEBHOOK_SECRET: 'invalid_secret',
      }),
    ).toThrow(/whsec_/);
  });

  it('requires COOKIE_SECURE=true in production', () => {
    expect(() =>
      validateEnv({
        ...baseTestEnv(),
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/nearkart',
        DIRECT_URL: 'postgresql://user:pass@localhost:5432/nearkart',
        JWT_SECRET: 'test-only-jwt-secret-min-16-chars',
        COOKIE_SECURE: 'false',
      }),
    ).toThrow(/COOKIE_SECURE/);
  });

  it('requires DATABASE_URL and DIRECT_URL outside test mode', () => {
    expect(() =>
      validateEnv({
        ...baseTestEnv(),
        NODE_ENV: 'development',
        JWT_SECRET: 'test-only-jwt-secret-min-16-chars',
      }),
    ).toThrow(/DATABASE_URL/);
  });

  it('requires JWT_SECRET (min 16 chars) outside test mode', () => {
    expect(() =>
      validateEnv({
        ...baseTestEnv(),
        NODE_ENV: 'development',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/nearkart',
        DIRECT_URL: 'postgresql://user:pass@localhost:5432/nearkart',
      }),
    ).toThrow(/JWT_SECRET/);

    expect(() =>
      validateEnv({
        ...baseTestEnv(),
        NODE_ENV: 'development',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/nearkart',
        DIRECT_URL: 'postgresql://user:pass@localhost:5432/nearkart',
        JWT_SECRET: 'too-short',
      }),
    ).toThrow(/JWT_SECRET/);
  });

  it('rejects ALLOWED_ORIGINS entries containing paths', () => {
    expect(() =>
      validateEnv({
        ...baseTestEnv(),
        ALLOWED_ORIGINS: 'http://localhost:3000/api',
      }),
    ).toThrow(/ALLOWED_ORIGINS/);
  });

  it('rejects invalid Greater Austin bounding box bounds', () => {
    expect(() =>
      validateEnv({
        ...baseTestEnv(),
        AUSTIN_BOUNDS_MIN_LAT: '31',
        AUSTIN_BOUNDS_MAX_LAT: '30',
      }),
    ).toThrow(/bounding box/i);
  });
});
