import {
  escapeHtml,
  generateEmailOtp,
  generateOpaqueToken,
  hashEmailOtp,
  hashPasswordResetToken,
  hashRefreshToken,
  parseDurationToMs,
  safeTimingEqualHex,
} from '../../src/modules/auth/auth.crypto';
import { DEV_STATIC_EMAIL_OTP } from '../../src/modules/auth/auth.constants';

describe('auth.crypto', () => {
  it('returns static dev OTP only in development and test', () => {
    expect(generateEmailOtp('development')).toBe(DEV_STATIC_EMAIL_OTP);
    expect(generateEmailOtp('test')).toBe(DEV_STATIC_EMAIL_OTP);
  });

  it('returns a random 6-digit numeric OTP in production', () => {
    const samples = new Set<string>();
    for (let i = 0; i < 20; i += 1) {
      const otp = generateEmailOtp('production');
      expect(otp).toMatch(/^\d{6}$/);
      samples.add(otp);
    }
    // Over 20 uniform draws in [100000, 999999], collisions are astronomically rare.
    expect(samples.size).toBeGreaterThan(1);
  });

  it('domain-separates email OTP hashes per userId so dev OTPs never collide', () => {
    const h1 = hashEmailOtp('user-1', '123456');
    const h2 = hashEmailOtp('user-2', '123456');
    expect(h1).not.toBe(h2);
    expect(h1).toBe(hashEmailOtp('user-1', '123456'));
    expect(h1).toHaveLength(64);
  });

  it('domain-separates refresh and password-reset hashes from each other', () => {
    const raw = generateOpaqueToken(32);
    expect(raw.length).toBeGreaterThanOrEqual(40);
    expect(hashRefreshToken(raw)).not.toBe(hashPasswordResetToken(raw));
  });

  it('performs constant-time hex comparison safely on equal and unequal lengths', () => {
    const hash = hashRefreshToken('token-a');
    expect(safeTimingEqualHex(hash, hash)).toBe(true);
    expect(safeTimingEqualHex(hash, hashRefreshToken('token-b'))).toBe(false);
    expect(safeTimingEqualHex('abc', 'abcd')).toBe(false);
  });

  it('parses duration strings with fallback', () => {
    expect(parseDurationToMs('30s')).toBe(30_000);
    expect(parseDurationToMs('15m')).toBe(900_000);
    expect(parseDurationToMs('2h')).toBe(7_200_000);
    expect(parseDurationToMs('7d')).toBe(604_800_000);
    expect(parseDurationToMs('invalid')).toBe(900_000);
  });

  it('escapes HTML special characters in email template values', () => {
    expect(escapeHtml(`<script>"a"&'b'</script>`)).toBe(
      '&lt;script&gt;&quot;a&quot;&amp;&#39;b&#39;&lt;/script&gt;',
    );
  });
});
