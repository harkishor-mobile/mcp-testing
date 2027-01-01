import { validateEnv } from '../../src/config/env.validation';

function baseTestEnv(): Record<string, unknown> {
  return {
    NODE_ENV: 'test',
    PORT: '4000',
    API_PREFIX: 'api/v1',
    FRONTEND_URL: 'http://localhost:3000',
    ALLOWED_ORIGINS: 'http://localhost:3000,http://localhost:3001',
    STRIPE_LIVE_MODE: 'false',
    STRIPE_SECRET_KEY: 'sk_test_placeholder_key',
    STRIPE_PUBLISHABLE_KEY: 'pk_test_placeholder_key',
    STRIPE_WEBHOOK_SECRET: 'whsec_placeholder_secret',
  };
}

describe('validateEnv', () => {
  it('accepts a valid Stripe TEST-mode configuration without cookie variables', () => {
    const result = validateEnv(baseTestEnv());

    expect(result.NODE_ENV).toBe('test');
    expect(result.PORT).toBe(4000);
    expect(result.API_PREFIX).toBe('api/v1');
    expect(result.STRIPE_LIVE_MODE).toBe(false);
    expect(result.ALLOWED_ORIGINS_LIST).toEqual([
      'http://localhost:3000',
      'http://localhost:3001',
    ]);
    expect(result.MAX_IMAGE_UPLOAD_BYTES).toBe(4_194_304);
    expect(result.DEFAULT_TIMEZONE).toBe('America/Chicago');
    expect(result.DEFAULT_CURRENCY).toBe('USD');
  });

  it.each(['sk_test_placeholder_key', 'rk_test_placeholder_key'])(
    'accepts valid Stripe TEST secret key prefix in TEST mode: %s',
    (secretKey) => {
      const result = validateEnv({
        ...baseTestEnv(),
        STRIPE_SECRET_KEY: secretKey,
      });

      expect(result.STRIPE_LIVE_MODE).toBe(false);
      expect(result.STRIPE_SECRET_KEY).toBe(secretKey);
    },
  );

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

  it.each(['pk_test_secret_leak_check', 'pk_live_secret_leak_check'])(
    'rejects publishable key passed as STRIPE_SECRET_KEY without leaking value (%s)',
    (publishableKey) => {
      let caughtError: Error | undefined;
      try {
        validateEnv({
          ...baseTestEnv(),
          STRIPE_SECRET_KEY: publishableKey,
        });
      } catch (err) {
        caughtError = err as Error;
      }

      expect(caughtError).toBeDefined();
      expect(caughtError?.message).toMatch(/publishable key/i);
      expect(caughtError?.message).not.toContain(publishableKey);
    },
  );

  it('rejects publishable key passed as STRIPE_SECRET_KEY in LIVE mode without leaking value', () => {
    const leaked = 'pk_live_should_never_appear';
    let caughtError: Error | undefined;
    try {
      validateEnv({
        ...baseTestEnv(),
        STRIPE_LIVE_MODE: 'true',
        STRIPE_SECRET_KEY: leaked,
        STRIPE_PUBLISHABLE_KEY: 'pk_live_placeholder_key',
      });
    } catch (err) {
      caughtError = err as Error;
    }

    expect(caughtError).toBeDefined();
    expect(caughtError?.message).toMatch(/publishable key/i);
    expect(caughtError?.message).not.toContain(leaked);
  });

  it.each([
    'sk_live_should_fail',
    'rk_live_should_fail',
    'whsec_wrong_field',
    'invalid_secret_value',
  ])('rejects invalid STRIPE_SECRET_KEY when STRIPE_LIVE_MODE=false without leaking value (%s)', (badKey) => {
    let caughtError: Error | undefined;
    try {
      validateEnv({
        ...baseTestEnv(),
        STRIPE_SECRET_KEY: badKey,
      });
    } catch (err) {
      caughtError = err as Error;
    }

    expect(caughtError).toBeDefined();
    expect(caughtError?.message).toMatch(/sk_test_.*rk_test_/);
    expect(caughtError?.message).not.toContain(badKey);
  });

  it('rejects live publishable key when STRIPE_LIVE_MODE=false without leaking value', () => {
    const livePk = 'pk_live_should_fail';
    let caughtError: Error | undefined;
    try {
      validateEnv({
        ...baseTestEnv(),
        STRIPE_PUBLISHABLE_KEY: livePk,
      });
    } catch (err) {
      caughtError = err as Error;
    }

    expect(caughtError).toBeDefined();
    expect(caughtError?.message).toMatch(/pk_test_/);
    expect(caughtError?.message).not.toContain(livePk);
  });

  it.each(['sk_test_placeholder_key', 'rk_test_placeholder_key', 'rk_live_placeholder_key'])(
    'refuses to fall back when STRIPE_LIVE_MODE=true has non-sk_live_ key (%s)',
    (badLiveKey) => {
      let caughtError: Error | undefined;
      try {
        validateEnv({
          ...baseTestEnv(),
          STRIPE_LIVE_MODE: 'true',
          STRIPE_SECRET_KEY: badLiveKey,
          STRIPE_PUBLISHABLE_KEY: 'pk_live_placeholder_key',
        });
      } catch (err) {
        caughtError = err as Error;
      }

      expect(caughtError).toBeDefined();
      expect(caughtError?.message).toMatch(/sk_live_/);
      expect(caughtError?.message).not.toContain(badLiveKey);
    },
  );

  it('rejects test publishable key when STRIPE_LIVE_MODE=true', () => {
    expect(() =>
      validateEnv({
        ...baseTestEnv(),
        STRIPE_LIVE_MODE: 'true',
        STRIPE_SECRET_KEY: 'sk_live_placeholder_key',
        STRIPE_PUBLISHABLE_KEY: 'pk_test_placeholder_key',
      }),
    ).toThrow(/pk_live_/);
  });

  it('fails closed when STRIPE_LIVE_MODE=true even with live key prefixes', () => {
    expect(() =>
      validateEnv({
        ...baseTestEnv(),
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/nearkart',
        DIRECT_URL: 'postgresql://user:pass@localhost:5432/nearkart',
        JWT_SECRET: 'test-only-jwt-secret-min-16-chars',
        STRIPE_LIVE_MODE: 'true',
        STRIPE_SECRET_KEY: 'sk_live_placeholder_key',
        STRIPE_PUBLISHABLE_KEY: 'pk_live_placeholder_key',
      }),
    ).toThrow(/not authorized/i);
  });

  it('rejects invalid STRIPE_WEBHOOK_SECRET prefix without leaking value', () => {
    const badWhsec = 'invalid_secret_value';
    let caughtError: Error | undefined;
    try {
      validateEnv({
        ...baseTestEnv(),
        STRIPE_WEBHOOK_SECRET: badWhsec,
      });
    } catch (err) {
      caughtError = err as Error;
    }

    expect(caughtError).toBeDefined();
    expect(caughtError?.message).toMatch(/whsec_/);
    expect(caughtError?.message).not.toContain(badWhsec);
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

  it('validates Gmail SMTP and OTP_HASH_SECRET strictly when EMAIL_DELIVERY_ENABLED=true outside test mode', () => {
    const devBase = {
      ...baseTestEnv(),
      NODE_ENV: 'development',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/nearkart',
      DIRECT_URL: 'postgresql://user:pass@localhost:5432/nearkart',
      JWT_SECRET: 'dev-only-jwt-secret-min-16-chars',
      EMAIL_DELIVERY_ENABLED: 'true',
      SMTP_HOST: 'smtp.gmail.com',
      SMTP_PORT: '587',
      SMTP_SECURE: 'false',
    };

    expect(() => validateEnv(devBase)).toThrow(/SMTP_USER/);
    expect(() => validateEnv({ ...devBase, SMTP_USER: 'me@gmail.com' })).toThrow(/SMTP_PASSWORD/);
    expect(() =>
      validateEnv({ ...devBase, SMTP_USER: 'me@gmail.com', SMTP_PASSWORD: 'app-password' }),
    ).toThrow(/OTP_HASH_SECRET/);
    expect(() =>
      validateEnv({
        ...devBase,
        SMTP_USER: 'me@gmail.com',
        SMTP_PASSWORD: 'app-password',
        OTP_HASH_SECRET: 'too-short-secret',
      }),
    ).toThrow(/OTP_HASH_SECRET/);

    const ok = validateEnv({
      ...devBase,
      SMTP_USER: 'me@gmail.com',
      SMTP_PASSWORD: 'app-password',
      OTP_HASH_SECRET: 'a-very-strong-random-otp-hmac-secret-32chars+',
    });
    expect(ok.EMAIL_DELIVERY_ENABLED).toBe(true);
    expect(ok.SMTP_HOST).toBe('smtp.gmail.com');
    expect(ok.SMTP_PORT).toBe(587);
    expect(ok.SMTP_SECURE).toBe(false);
    expect(ok.SMTP_FROM_EMAIL).toBe('me@gmail.com');
    expect(ok.EMAIL_OTP_COOLDOWN_SECONDS).toBe(60);
  });

  it('rejects non-strict SMTP_SECURE and EMAIL_DELIVERY_ENABLED values', () => {
    expect(() =>
      validateEnv({ ...baseTestEnv(), SMTP_SECURE: 'yes' }),
    ).toThrow(/SMTP_SECURE/);
    expect(() =>
      validateEnv({ ...baseTestEnv(), EMAIL_DELIVERY_ENABLED: '1' }),
    ).toThrow(/EMAIL_DELIVERY_ENABLED/);
  });
});
