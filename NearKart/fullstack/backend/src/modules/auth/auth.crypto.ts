import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import type { NodeEnv } from '../../config/env.validation';
import { DEV_STATIC_EMAIL_OTP } from './auth.constants';

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

/**
 * Domain-separated OTP hash so identical development OTPs ("123456")
 * across different users never collide on AuthToken.tokenHash @unique
 * and cannot be replayed across accounts.
 */
export function hashEmailOtp(userId: string, otp: string): string {
  return sha256Hex(`email-otp:${userId}:${otp}`);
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
 * Static OTP "123456" is allowed ONLY outside production (development/test).
 * Production always uses a cryptographically random 6-digit OTP.
 */
export function generateEmailOtp(nodeEnv: NodeEnv): string {
  if (nodeEnv === 'production') {
    return randomInt(100_000, 1_000_000).toString();
  }
  return DEV_STATIC_EMAIL_OTP;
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

export function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
