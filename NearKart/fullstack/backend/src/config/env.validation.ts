import Joi from 'joi';

export type NodeEnv = 'development' | 'test' | 'production';

export interface ValidatedEnv {
  NODE_ENV: NodeEnv;
  PORT: number;
  TRUST_PROXY_HOPS: number;
  API_PREFIX: string;
  FRONTEND_URL: string;
  ALLOWED_ORIGINS: string;
  ALLOWED_ORIGINS_LIST: string[];
  DATABASE_URL?: string;
  DIRECT_URL?: string;
  JWT_SECRET?: string;
  JWT_ACCESS_EXPIRES_IN: string;
  REFRESH_TOKEN_EXPIRES_DAYS: number;
  STRIPE_LIVE_MODE: boolean;
  STRIPE_SECRET_KEY: string;
  STRIPE_PUBLISHABLE_KEY: string;
  STRIPE_WEBHOOK_SECRET: string;
  STRIPE_SUCCESS_URL: string;
  STRIPE_CANCEL_URL: string;
  EMAIL_DELIVERY_ENABLED: boolean;
  SMTP_HOST: string;
  SMTP_PORT: number;
  SMTP_USER?: string;
  SMTP_PASSWORD?: string;
  SMTP_SECURE: boolean;
  SMTP_FROM_EMAIL?: string;
  OTP_HASH_SECRET?: string;
  EMAIL_OTP_COOLDOWN_SECONDS: number;
  GEOAPIFY_API_KEY?: string;
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_API_KEY?: string;
  CLOUDINARY_API_SECRET?: string;
  FIREBASE_SERVICE_ACCOUNT_PATH?: string;
  DEFAULT_TIMEZONE: string;
  DEFAULT_CURRENCY: string;
  BOOKING_HOLD_MINUTES: number;
  DEFAULT_CANCELLATION_HOURS: 12 | 24 | 48;
  MAX_IMAGE_UPLOAD_BYTES: number;
  WEBHOOK_PAYLOAD_RETENTION_DAYS: number;
  AUSTIN_BOUNDS_MIN_LAT: number;
  AUSTIN_BOUNDS_MAX_LAT: number;
  AUSTIN_BOUNDS_MIN_LNG: number;
  AUSTIN_BOUNDS_MAX_LNG: number;
}

const strictBooleanString = (fieldName: string) =>
  Joi.string()
    .valid('true', 'false')
    .required()
    .messages({
      'any.only': `${fieldName} must be the strict boolean string "true" or "false".`,
      'any.required': `${fieldName} is required.`,
    });

const rawEnvSchema = Joi.object<Record<string, unknown>>({
  NODE_ENV: Joi.string()
    .valid('development', 'test', 'production')
    .default('development'),
  PORT: Joi.number().integer().min(1).max(65535).default(4000),
  TRUST_PROXY_HOPS: Joi.number().integer().min(0).max(5).default(0),
  API_PREFIX: Joi.string()
    .trim()
    .pattern(/^[a-zA-Z0-9/_-]+$/)
    .default('api/v1'),
  FRONTEND_URL: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .required(),
  ALLOWED_ORIGINS: Joi.string().trim().min(1).required(),

  // Database (required in development/production; optional in offline test mode)
  DATABASE_URL: Joi.string()
    .uri({ scheme: ['postgres', 'postgresql'] })
    .when('NODE_ENV', {
      is: 'test',
      then: Joi.allow('').optional(),
      otherwise: Joi.required(),
    }),
  DIRECT_URL: Joi.string()
    .uri({ scheme: ['postgres', 'postgresql'] })
    .when('NODE_ENV', {
      is: 'test',
      then: Joi.allow('').optional(),
      otherwise: Joi.required(),
    }),

  // Auth (required outside offline test mode; use >= 32 bytes random secret)
  JWT_SECRET: Joi.string()
    .min(16)
    .when('NODE_ENV', {
      is: 'test',
      then: Joi.allow('').optional(),
      otherwise: Joi.required(),
    }),
  JWT_ACCESS_EXPIRES_IN: Joi.string().trim().default('15m'),
  REFRESH_TOKEN_EXPIRES_DAYS: Joi.number().integer().min(1).max(90).default(14),

  // Stripe mode switch & credentials
  STRIPE_LIVE_MODE: strictBooleanString('STRIPE_LIVE_MODE'),
  STRIPE_SECRET_KEY: Joi.string().trim().min(1).required(),
  STRIPE_PUBLISHABLE_KEY: Joi.string().trim().min(1).required(),
  STRIPE_WEBHOOK_SECRET: Joi.string().trim().min(1).required(),
  STRIPE_SUCCESS_URL: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .default(
      'http://localhost:3000/checkout/result?bookingId={BOOKING_ID}&session_id={CHECKOUT_SESSION_ID}',
    ),
  STRIPE_CANCEL_URL: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .default('http://localhost:3000/checkout/result?bookingId={BOOKING_ID}&cancelled=true'),

  // External integrations — Gmail SMTP + Nodemailer (NK-19)
  EMAIL_DELIVERY_ENABLED: Joi.string()
    .valid('true', 'false')
    .default('false')
    .messages({
      'any.only': 'EMAIL_DELIVERY_ENABLED must be the strict boolean string "true" or "false".',
    }),
  SMTP_HOST: Joi.string().trim().default('smtp.gmail.com'),
  SMTP_PORT: Joi.number().integer().min(1).max(65535).default(587),
  SMTP_USER: Joi.string().trim().allow('').optional(),
  SMTP_PASSWORD: Joi.string().allow('').optional(),
  SMTP_SECURE: Joi.string()
    .valid('true', 'false')
    .default('false')
    .messages({
      'any.only': 'SMTP_SECURE must be the strict boolean string "true" or "false".',
    }),
  SMTP_FROM_EMAIL: Joi.string().trim().allow('').optional(),
  // Dedicated backend-only HMAC-SHA256 secret for 6-digit OTP hashing (never expose to frontend)
  OTP_HASH_SECRET: Joi.string().allow('').optional(),
  EMAIL_OTP_COOLDOWN_SECONDS: Joi.number().integer().min(1).max(600).default(60),
  GEOAPIFY_API_KEY: Joi.string().trim().allow('').optional(),
  CLOUDINARY_CLOUD_NAME: Joi.string().trim().allow('').optional(),
  CLOUDINARY_API_KEY: Joi.string().trim().allow('').optional(),
  CLOUDINARY_API_SECRET: Joi.string().trim().allow('').optional(),
  // Backend-only path to Firebase Admin SDK service-account JSON (never expose to frontend)
  FIREBASE_SERVICE_ACCOUNT_PATH: Joi.string().trim().allow('').optional(),

  // Defaults & operational config
  DEFAULT_TIMEZONE: Joi.string().trim().default('America/Chicago'),
  DEFAULT_CURRENCY: Joi.string().valid('USD').default('USD'),
  BOOKING_HOLD_MINUTES: Joi.number().integer().min(30).max(1440).default(30),
  DEFAULT_CANCELLATION_HOURS: Joi.number().valid(12, 24, 48).default(24),
  MAX_IMAGE_UPLOAD_BYTES: Joi.number()
    .integer()
    .min(1024)
    .max(4194304)
    .default(4194304),
  WEBHOOK_PAYLOAD_RETENTION_DAYS: Joi.number().integer().min(1).max(3650).default(90),
  AUSTIN_BOUNDS_MIN_LAT: Joi.number().min(-90).max(90).default(29.95),
  AUSTIN_BOUNDS_MAX_LAT: Joi.number().min(-90).max(90).default(30.75),
  AUSTIN_BOUNDS_MIN_LNG: Joi.number().min(-180).max(180).default(-98.15),
  AUSTIN_BOUNDS_MAX_LNG: Joi.number().min(-180).max(180).default(-97.35),
}).unknown(true);

function parseAllowedOrigins(raw: string): string[] {
  const origins = raw
    .split(',')
    .map((entry) => entry.trim().replace(/\/+$/, ''))
    .filter((entry) => entry.length > 0);

  if (origins.length === 0) {
    throw new Error('Environment validation error: ALLOWED_ORIGINS must include at least one valid origin.');
  }

  for (const origin of origins) {
    let parsed: URL;
    try {
      parsed = new URL(origin);
    } catch {
      throw new Error(`Environment validation error: invalid origin in ALLOWED_ORIGINS: "${origin}".`);
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error(`Environment validation error: origin must use http or https: "${origin}".`);
    }
    if (parsed.origin !== origin) {
      throw new Error(
        `Environment validation error: ALLOWED_ORIGINS entry must not contain path/query: "${origin}".`,
      );
    }
  }

  return origins;
}

export function parseStrictBoolean(value: unknown, fieldName: string): boolean {
  if (value === 'true') {
    return true;
  }
  if (value === 'false') {
    return false;
  }
  throw new Error(
    `Environment validation error: ${fieldName} must be the strict boolean string "true" or "false".`,
  );
}

export function validateStripeConfig(env: {
  STRIPE_LIVE_MODE: boolean;
  STRIPE_SECRET_KEY: string;
  STRIPE_PUBLISHABLE_KEY: string;
  STRIPE_WEBHOOK_SECRET: string;
}): void {
  const { STRIPE_LIVE_MODE, STRIPE_SECRET_KEY, STRIPE_PUBLISHABLE_KEY, STRIPE_WEBHOOK_SECRET } = env;

  if (!STRIPE_WEBHOOK_SECRET.startsWith('whsec_')) {
    throw new Error(
      'Environment validation error: STRIPE_WEBHOOK_SECRET must start with "whsec_".',
    );
  }

  // Never allow a publishable key to be configured in STRIPE_SECRET_KEY, and
  // never include actual key values in validation errors.
  if (STRIPE_SECRET_KEY.startsWith('pk_')) {
    throw new Error(
      'Environment validation error: STRIPE_SECRET_KEY must not be a publishable key.',
    );
  }

  if (STRIPE_LIVE_MODE) {
    if (!STRIPE_SECRET_KEY.startsWith('sk_live_')) {
      throw new Error(
        'Environment validation error: STRIPE_LIVE_MODE=true requires STRIPE_SECRET_KEY starting with "sk_live_". Refusing to fall back to test mode.',
      );
    }
    if (!STRIPE_PUBLISHABLE_KEY.startsWith('pk_live_')) {
      throw new Error(
        'Environment validation error: STRIPE_LIVE_MODE=true requires STRIPE_PUBLISHABLE_KEY starting with "pk_live_". Refusing to fall back to test mode.',
      );
    }

    // Critical production safety gate: live payments remain unauthorized until
    // legal/accounting validation (ADR-01, ADR-02, NEW-6, T&C disclosures) completes.
    throw new Error(
      'Production payment gate blocked: STRIPE_LIVE_MODE=true is not authorized. Live payments remain blocked until legal/accounting validation (ADR-01, ADR-02, NEW-6, T&C disclosures) and explicit production sign-off are completed. Never fall back silently to Stripe test mode.',
    );
  }

  const isValidTestSecretKey =
    STRIPE_SECRET_KEY.startsWith('sk_test_') || STRIPE_SECRET_KEY.startsWith('rk_test_');
  if (!isValidTestSecretKey) {
    throw new Error(
      'Environment validation error: STRIPE_LIVE_MODE=false requires STRIPE_SECRET_KEY starting with "sk_test_" or "rk_test_".',
    );
  }
  if (!STRIPE_PUBLISHABLE_KEY.startsWith('pk_test_')) {
    throw new Error(
      'Environment validation error: STRIPE_LIVE_MODE=false requires STRIPE_PUBLISHABLE_KEY starting with "pk_test_".',
    );
  }
}

export function validateEnv(config: Record<string, unknown>): ValidatedEnv {
  // Explicitly validate raw STRIPE_LIVE_MODE before Joi coercion to guarantee
  // arbitrary strings/booleans/numbers never slip through.
  const stripeLiveMode = parseStrictBoolean(config.STRIPE_LIVE_MODE, 'STRIPE_LIVE_MODE');
  const emailDeliveryEnabled =
    config.EMAIL_DELIVERY_ENABLED === undefined || config.EMAIL_DELIVERY_ENABLED === ''
      ? false
      : parseStrictBoolean(config.EMAIL_DELIVERY_ENABLED, 'EMAIL_DELIVERY_ENABLED');
  const smtpSecure =
    config.SMTP_SECURE === undefined || config.SMTP_SECURE === ''
      ? false
      : parseStrictBoolean(config.SMTP_SECURE, 'SMTP_SECURE');

  const { error, value } = rawEnvSchema.validate(
    {
      ...config,
      STRIPE_LIVE_MODE: String(stripeLiveMode),
      EMAIL_DELIVERY_ENABLED: String(emailDeliveryEnabled),
      SMTP_SECURE: String(smtpSecure),
    },
    {
      abortEarly: false,
      convert: true,
    },
  );

  if (error) {
    throw new Error(`Environment validation error: ${error.message}`);
  }

  const parsed = value as Record<string, unknown>;
  const nodeEnv = parsed.NODE_ENV as NodeEnv;
  const allowedOriginsRaw = parsed.ALLOWED_ORIGINS as string;
  const allowedOriginsList = parseAllowedOrigins(allowedOriginsRaw);

  const stripeSecretKey = parsed.STRIPE_SECRET_KEY as string;
  const stripePublishableKey = parsed.STRIPE_PUBLISHABLE_KEY as string;
  const stripeWebhookSecret = parsed.STRIPE_WEBHOOK_SECRET as string;

  validateStripeConfig({
    STRIPE_LIVE_MODE: stripeLiveMode,
    STRIPE_SECRET_KEY: stripeSecretKey,
    STRIPE_PUBLISHABLE_KEY: stripePublishableKey,
    STRIPE_WEBHOOK_SECRET: stripeWebhookSecret,
  });

  const minLat = parsed.AUSTIN_BOUNDS_MIN_LAT as number;
  const maxLat = parsed.AUSTIN_BOUNDS_MAX_LAT as number;
  const minLng = parsed.AUSTIN_BOUNDS_MIN_LNG as number;
  const maxLng = parsed.AUSTIN_BOUNDS_MAX_LNG as number;

  if (minLat >= maxLat || minLng >= maxLng) {
    throw new Error(
      'Environment validation error: Greater Austin bounding box bounds must satisfy min < max.',
    );
  }

  const smtpHost = (parsed.SMTP_HOST as string) || 'smtp.gmail.com';
  const smtpPort = parsed.SMTP_PORT as number;
  const smtpUser = ((parsed.SMTP_USER as string) || '').trim() || undefined;
  const smtpPassword = (parsed.SMTP_PASSWORD as string) || undefined;
  const smtpFromEmail = ((parsed.SMTP_FROM_EMAIL as string) || '').trim() || smtpUser;
  const otpHashSecret = ((parsed.OTP_HASH_SECRET as string) || '').trim() || undefined;

  if (emailDeliveryEnabled && nodeEnv !== 'test') {
    if (!smtpUser) {
      throw new Error(
        'Environment validation error: SMTP_USER is required when EMAIL_DELIVERY_ENABLED=true.',
      );
    }
    if (!smtpPassword || smtpPassword.trim().length === 0) {
      throw new Error(
        'Environment validation error: SMTP_PASSWORD is required when EMAIL_DELIVERY_ENABLED=true.',
      );
    }
    if (!smtpFromEmail) {
      throw new Error(
        'Environment validation error: SMTP_FROM_EMAIL (or SMTP_USER) is required when EMAIL_DELIVERY_ENABLED=true.',
      );
    }
    if (!otpHashSecret || otpHashSecret.length < 32) {
      throw new Error(
        'Environment validation error: OTP_HASH_SECRET (minimum 32 characters) is required when EMAIL_DELIVERY_ENABLED=true.',
      );
    }
  } else if (otpHashSecret && otpHashSecret.length < 32) {
    throw new Error(
      'Environment validation error: OTP_HASH_SECRET must be at least 32 characters when provided.',
    );
  }

  return {
    NODE_ENV: nodeEnv,
    PORT: parsed.PORT as number,
    TRUST_PROXY_HOPS: parsed.TRUST_PROXY_HOPS as number,
    API_PREFIX: (parsed.API_PREFIX as string).replace(/^\/+|\/+$/g, ''),
    FRONTEND_URL: parsed.FRONTEND_URL as string,
    ALLOWED_ORIGINS: allowedOriginsRaw,
    ALLOWED_ORIGINS_LIST: allowedOriginsList,
    DATABASE_URL: (parsed.DATABASE_URL as string) || undefined,
    DIRECT_URL: (parsed.DIRECT_URL as string) || undefined,
    JWT_SECRET: (parsed.JWT_SECRET as string) || undefined,
    JWT_ACCESS_EXPIRES_IN: parsed.JWT_ACCESS_EXPIRES_IN as string,
    REFRESH_TOKEN_EXPIRES_DAYS: parsed.REFRESH_TOKEN_EXPIRES_DAYS as number,
    STRIPE_LIVE_MODE: stripeLiveMode,
    STRIPE_SECRET_KEY: stripeSecretKey,
    STRIPE_PUBLISHABLE_KEY: stripePublishableKey,
    STRIPE_WEBHOOK_SECRET: stripeWebhookSecret,
    STRIPE_SUCCESS_URL: parsed.STRIPE_SUCCESS_URL as string,
    STRIPE_CANCEL_URL: parsed.STRIPE_CANCEL_URL as string,
    EMAIL_DELIVERY_ENABLED: emailDeliveryEnabled,
    SMTP_HOST: smtpHost,
    SMTP_PORT: smtpPort,
    SMTP_USER: smtpUser,
    SMTP_PASSWORD: smtpPassword,
    SMTP_SECURE: smtpSecure,
    SMTP_FROM_EMAIL: smtpFromEmail,
    OTP_HASH_SECRET: otpHashSecret,
    EMAIL_OTP_COOLDOWN_SECONDS: parsed.EMAIL_OTP_COOLDOWN_SECONDS as number,
    GEOAPIFY_API_KEY: (parsed.GEOAPIFY_API_KEY as string) || undefined,
    CLOUDINARY_CLOUD_NAME: (parsed.CLOUDINARY_CLOUD_NAME as string) || undefined,
    CLOUDINARY_API_KEY: (parsed.CLOUDINARY_API_KEY as string) || undefined,
    CLOUDINARY_API_SECRET: (parsed.CLOUDINARY_API_SECRET as string) || undefined,
    FIREBASE_SERVICE_ACCOUNT_PATH:
      ((parsed.FIREBASE_SERVICE_ACCOUNT_PATH as string) || '').trim() || undefined,
    DEFAULT_TIMEZONE: parsed.DEFAULT_TIMEZONE as string,
    DEFAULT_CURRENCY: parsed.DEFAULT_CURRENCY as string,
    BOOKING_HOLD_MINUTES: parsed.BOOKING_HOLD_MINUTES as number,
    DEFAULT_CANCELLATION_HOURS: parsed.DEFAULT_CANCELLATION_HOURS as 12 | 24 | 48,
    MAX_IMAGE_UPLOAD_BYTES: parsed.MAX_IMAGE_UPLOAD_BYTES as number,
    WEBHOOK_PAYLOAD_RETENTION_DAYS: parsed.WEBHOOK_PAYLOAD_RETENTION_DAYS as number,
    AUSTIN_BOUNDS_MIN_LAT: minLat,
    AUSTIN_BOUNDS_MAX_LAT: maxLat,
    AUSTIN_BOUNDS_MIN_LNG: minLng,
    AUSTIN_BOUNDS_MAX_LNG: maxLng,
  };
}
