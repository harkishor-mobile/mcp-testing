export const BCRYPT_COST = 12;
export const EMAIL_OTP_LENGTH = 6;
export const EMAIL_OTP_TTL_MINUTES = 15;
export const EMAIL_OTP_MAX_ATTEMPTS = 5;
export const EMAIL_OTP_COOLDOWN_SECONDS = 60;
export const PASSWORD_RECOVERY_OTP_TTL_MINUTES = 15;
export const PASSWORD_RESET_AUTH_TTL_MINUTES = 10;
export const TOKEN_TYPE_BEARER = 'Bearer';

/**
 * Shared development/testing accounts permitted to receive static OTP "123456"
 * strictly when NODE_ENV === 'development'. Never active in production or test.
 */
export const DEV_STATIC_OTP = '123456';
export const DEV_STATIC_OTP_ALLOWLIST = new Set<string>([
  'har@yopmail.com',
  'peter@yopmail.com',
]);
