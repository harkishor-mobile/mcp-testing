import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import {
  DEV_STATIC_OTP,
  DEV_STATIC_OTP_ALLOWLIST,
  EMAIL_OTP_LENGTH,
} from './auth.constants';

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function hmacSha256Hex(secret: string, value: string): string {
  return createHmac('sha256', secret).update(value, 'utf8').digest('hex');
}

/**
 * Domain-separated HMAC-SHA256 OTP hash using a dedicated backend-only OTP_HASH_SECRET.
 * Prevents offline brute-force of 6-digit OTPs even if database records are compromised,
 * and prevents collisions or cross-account replay.
 */
export function hashEmailOtp(userId: string, otp: string, secret: string): string {
  return hmacSha256Hex(secret, `email-otp:${userId}:${otp}`);
}

/**
 * Distinct domain-separated HMAC-SHA256 hash for Password Recovery OTPs.
 * Ensures an email-verification OTP can never be replayed for password recovery or vice versa.
 */
export function hashPasswordRecoveryOtp(userId: string, otp: string, secret: string): string {
  return hmacSha256Hex(secret, `password-recovery-otp:${userId}:${otp}`);
}

export function hashPasswordResetToken(token: string): string {
  return sha256Hex(`password-reset:${token}`);
}

export function hashRefreshToken(token: string): string {
  return sha256Hex(`refresh:${token}`);
}

export function generateOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

/**
 * Cryptographically secure 6-digit numeric OTP string preserving leading zeros
 * (e.g., "004291"). Never uses Math.random() or static development codes.
 */
export function generateEmailOtp(): string {
  const max = 10 ** EMAIL_OTP_LENGTH;
  return randomInt(0, max).toString().padStart(EMAIL_OTP_LENGTH, '0');
}

/**
 * Returns static OTP "123456" ONLY when NODE_ENV === 'development' AND the recipient
 * is in the explicit shared test-account allowlist. Every other account and environment
 * always receives a CSPRNG dynamic 6-digit OTP.
 */
export function generateEmailOtpForUser(email: string, nodeEnv: string): string {
  if (
    nodeEnv === 'development' &&
    DEV_STATIC_OTP_ALLOWLIST.has(email.trim().toLowerCase())
  ) {
    return DEV_STATIC_OTP;
  }
  return generateEmailOtp();
}

export function safeTimingEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

export function parseDurationToMs(raw: string): number {
  const match = raw.trim().match(/^(\d+)([smhd])$/);
  if (!match) {
    return 15 * 60 * 1000;
  }
  const amount = Number(match[1]);
  const unit = match[2];
  switch (unit) {
    case 's':
      return amount * 1000;
    case 'm':
      return amount * 60 * 1000;
    case 'h':
      return amount * 60 * 60 * 1000;
    case 'd':
      return amount * 24 * 60 * 60 * 1000;
    default:
      return 15 * 60 * 1000;
  }
}

export { escapeHtml } from '../../common/utils/html-escape.util';
