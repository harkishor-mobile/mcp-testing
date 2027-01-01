import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/**
 * Encrypted session cookie (ADR-18 Option W1). Server only: never import this from a client component.
 *
 * The cookie holds the opaque refresh token, sealed with AES-256-GCM. Page scripts cannot read it
 * (`HttpOnly`), other sites cannot send it (`SameSite=Lax`), and it only travels to `/api/auth`, so
 * it never reaches pages, assets or the NestJS API.
 */
export const SESSION_COOKIE = 'nk_session';
const SESSION_COOKIE_PATH = '/api/auth';
const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const TAG_BYTES = 16;
const MIN_SECRET_LENGTH = 32;
const DEFAULT_MAX_AGE_DAYS = 14;

export class SessionSecretError extends Error {
  constructor() {
    super(`SESSION_COOKIE_SECRET must be set to at least ${MIN_SECRET_LENGTH} characters.`);
    this.name = 'SessionSecretError';
  }
}

function encryptionKey(): Buffer {
  const secret = process.env.SESSION_COOKIE_SECRET?.trim() ?? '';
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new SessionSecretError();
  }
  return createHash('sha256').update(secret).digest();
}

export function sealRefreshToken(refreshToken: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, encryptionKey(), iv);
  cipher.setAAD(Buffer.from(SESSION_COOKIE));
  const sealed = Buffer.concat([cipher.update(refreshToken, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), sealed]).toString('base64url');
}

/** Returns null for a cookie that is missing, altered, or sealed with another secret. */
export function openRefreshToken(value: string | undefined): string | null {
  if (!value) {
    return null;
  }
  const key = encryptionKey();
  const raw = Buffer.from(value, 'base64url');
  if (raw.length <= IV_BYTES + TAG_BYTES) {
    return null;
  }
  try {
    const decipher = createDecipheriv(ALGORITHM, key, raw.subarray(0, IV_BYTES), {
      authTagLength: TAG_BYTES,
    });
    decipher.setAAD(Buffer.from(SESSION_COOKIE));
    decipher.setAuthTag(raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
    return Buffer.concat([
      decipher.update(raw.subarray(IV_BYTES + TAG_BYTES)),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    return null;
  }
}

/** Matches the backend's REFRESH_TOKEN_EXPIRES_DAYS. The backend still decides when a token expires. */
function maxAgeSeconds(): number {
  const days = Number(process.env.SESSION_COOKIE_MAX_AGE_DAYS);
  return (Number.isInteger(days) && days > 0 ? days : DEFAULT_MAX_AGE_DAYS) * 86_400;
}

export function sessionCookieOptions(clear = false) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: SESSION_COOKIE_PATH,
    maxAge: clear ? 0 : maxAgeSeconds(),
  };
}
