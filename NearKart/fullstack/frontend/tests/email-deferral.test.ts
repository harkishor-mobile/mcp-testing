import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { strings } from '@/config/strings';

describe('email delivery copy and SMTP migration (NK-19)', () => {
  it('references Gmail SMTP via Nodemailer (not Resend) in privacy copy', () => {
    const privacy = JSON.stringify(strings.policies.privacy.sections);
    assert.ok(privacy.includes('Gmail SMTP via Nodemailer'));
    assert.ok(!privacy.includes('Resend'));
  });

  it('keeps honest fallback messages with zero fake delivery claims', () => {
    assert.equal(
      strings.auth.verificationDeferredText,
      'Email verification is temporarily unavailable. You can continue using the currently available features.',
    );
    assert.equal(
      strings.auth.forgotDeferredText,
      'Password recovery via email is temporarily unavailable. Please try again later.',
    );
    assert.ok(!strings.auth.verificationDeferredText.toLowerCase().includes('sent'));
    assert.ok(!strings.auth.forgotDeferredText.toLowerCase().includes('on its way'));
  });
});
