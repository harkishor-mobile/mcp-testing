import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { strings } from '@/config/strings';
import { ApiClientError } from '@/lib/api-client';
import { toFormErrors } from '@/lib/form-errors';
import {
  clearOtpDigitAt,
  sanitizeOtpDigits,
  splitOtpDigits,
  updateOtpDigitAt,
} from '@/lib/otp';
import { getPostAuthPath, getSafeNextPath, withNext } from '@/lib/post-auth-path';
import {
  validateEmail,
  validateNewPassword,
  validateOptionalPhone,
  validateOtp,
} from '@/lib/validation';

describe('post-auth navigation', () => {
  it('rejects destinations on other sites and auth pages', () => {
    for (const next of [
      null, '', 'https://evil.test', '//evil.test', '/\\evil.test', '/\t/evil.test', '/.//evil.test',
      'javascript:alert(1)', '/login', '/register?role=business',
    ]) {
      assert.equal(getSafeNextPath(next), null, String(next));
    }
    assert.equal(getSafeNextPath('/book/zen?serviceId=1'), '/book/zen?serviceId=1');
  });

  it('prefers next, then the role home, then the homepage', () => {
    const all = () => true;
    assert.equal(getPostAuthPath('CUSTOMER', '/book/zen', all), '/book/zen');
    assert.equal(getPostAuthPath('CUSTOMER', null, all), '/dashboard');
    assert.equal(getPostAuthPath('BUSINESS_OWNER', '//evil.test', all), '/owner');
    assert.equal(getPostAuthPath('CUSTOMER', '/not-built', () => false), '/');
  });

  it('carries only a safe next between auth pages', () => {
    assert.equal(withNext('/register', '/book/zen'), '/register?next=%2Fbook%2Fzen');
    assert.equal(withNext('/register', '//evil.test'), '/register');
  });
});

describe('form errors and validation', () => {
  it('maps API field errors, form errors and throttling', () => {
    const invalid = new ApiClientError(400, 'Validation failed', [{ field: 'email', message: 'Bad email' }]);
    assert.deepEqual(toFormErrors(invalid, ['email']), { fields: { email: 'Bad email' }, message: null });
    assert.equal(toFormErrors(invalid, ['other']).message, 'Validation failed');
    assert.match(toFormErrors(new ApiClientError(429, 'Throttler'), []).message ?? '', /Too many attempts/);
    assert.match(toFormErrors(new Error('internal detail'), []).message ?? '', /Something went wrong/);
  });

  it('mirrors backend limits', () => {
    assert.equal(validateEmail(' a@b.co '), undefined);
    assert.ok(validateEmail('a@b'));
    assert.ok(validateNewPassword('1234567'));
    assert.equal(validateNewPassword('12345678'), undefined);
    assert.ok(validateNewPassword('x'.repeat(129)));
    assert.ok(validateOtp('12345a'));
    assert.ok(validateOtp('4291'));
    assert.equal(validateOtp('004291'), undefined);
    assert.equal(validateOtp('123456'), undefined);
    assert.equal(validateOptionalPhone(''), undefined);
    assert.equal(validateOptionalPhone('   '), undefined);
    assert.equal(validateOptionalPhone('+1 512-555-0102'), undefined);
    assert.ok(validateOptionalPhone('1'.repeat(31)));
  });

  it('supports leading-zero-safe OTP input helpers and OTP recovery copy', () => {
    assert.equal(sanitizeOtpDigits('Your code is 00-42-91!'), '004291');
    assert.deepEqual(splitOtpDigits('0042'), ['0', '0', '4', '2', '', '']);
    assert.equal(updateOtpDigitAt('0042', 4, '91'), '004291');
    assert.equal(clearOtpDigitAt('004291', 1), '04291');
    assert.ok(strings.auth.forgotText.includes('6-digit recovery code'));
    assert.ok(!strings.auth.forgotSubmit.toLowerCase().includes('link'));
    assert.equal(strings.auth.resetDoneTitle, 'Password Reset Successful!');
    assert.equal(strings.auth.otpCopy, 'Copy Code');
    assert.equal(strings.auth.otpCopied, 'Copied!');
    assert.ok(strings.auth.otpCopyFailed.length > 10);
  });
});
