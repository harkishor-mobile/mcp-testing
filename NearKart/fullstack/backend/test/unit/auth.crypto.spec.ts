import {
  escapeHtml,
  generateEmailOtp,
  generateEmailOtpForUser,
  generateOpaqueToken,
  hashEmailOtp,
  hashPasswordRecoveryOtp,
  hashPasswordResetToken,
  hashRefreshToken,
  parseDurationToMs,
  safeTimingEqualHex,
} from '../../src/modules/auth/auth.crypto';

const SECRET_A = 'secret-a-minimum-32-characters-long!!';
const SECRET_B = 'secret-b-minimum-32-characters-long!!';

describe('auth.crypto', () => {
  it('generates cryptographically random 6-digit numeric OTP strings preserving leading zeros', () => {
    const samples = new Set<string>();
    for (let i = 0; i < 40; i += 1) {
      const otp = generateEmailOtp();
      expect(typeof otp).toBe('string');
      expect(otp).toMatch(/^\d{6}$/);
      samples.add(otp);
    }
    expect(samples.size).toBeGreaterThan(1);
  });

  it('uses static dev OTP 123456 only for allowlisted shared test accounts in development', () => {
    expect(generateEmailOtpForUser('har@yopmail.com', 'development')).toBe('123456');
    expect(generateEmailOtpForUser('peter@yopmail.com', 'development')).toBe('123456');
    expect(generateEmailOtpForUser('  HAR@Yopmail.com  ', 'development')).toBe('123456');
    expect(generateEmailOtpForUser(' PETER@YOPMAIL.COM ', 'development')).toBe('123456');

    const nonTestSamples = new Set<string>();
    const prodSamples = new Set<string>();
    const testEnvSamples = new Set<string>();
    for (let i = 0; i < 20; i += 1) {
      const otherDev = generateEmailOtpForUser('other@yopmail.com', 'development');
      const prodHar = generateEmailOtpForUser('har@yopmail.com', 'production');
      const testPeter = generateEmailOtpForUser('peter@yopmail.com', 'test');
      expect(otherDev).toMatch(/^\d{6}$/);
      expect(prodHar).toMatch(/^\d{6}$/);
      expect(testPeter).toMatch(/^\d{6}$/);
      nonTestSamples.add(otherDev);
      prodSamples.add(prodHar);
      testEnvSamples.add(testPeter);
    }
    expect(nonTestSamples.size).toBeGreaterThan(1);
    expect(prodSamples.size).toBeGreaterThan(1);
    expect(testEnvSamples.size).toBeGreaterThan(1);
  });

  it('hashes OTPs with HMAC-SHA256 using dedicated OTP_HASH_SECRET and domain-separates per userId', () => {
    const h1 = hashEmailOtp('user-1', '004291', SECRET_A);
    const h2 = hashEmailOtp('user-2', '004291', SECRET_A);
    const hDifferentSecret = hashEmailOtp('user-1', '004291', SECRET_B);
    expect(h1).toHaveLength(64);
    expect(h1).not.toBe('004291');
    expect(h1).not.toBe(h2);
    expect(h1).not.toBe(hDifferentSecret);
    expect(h1).toBe(hashEmailOtp('user-1', '004291', SECRET_A));
  });

  it('domain-separates email verification OTP and password recovery OTP hashes', () => {
    const verifyHash = hashEmailOtp('user-1', '004291', SECRET_A);
    const recoveryHash = hashPasswordRecoveryOtp('user-1', '004291', SECRET_A);
    expect(verifyHash).toHaveLength(64);
    expect(recoveryHash).toHaveLength(64);
    expect(verifyHash).not.toBe(recoveryHash);
    expect(recoveryHash).not.toBe(hashPasswordRecoveryOtp('user-2', '004291', SECRET_A));
    expect(recoveryHash).not.toBe(hashPasswordRecoveryOtp('user-1', '004291', SECRET_B));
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
