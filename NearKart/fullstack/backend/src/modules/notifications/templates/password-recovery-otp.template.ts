import {
  renderHeading,
  renderHeroIllustration,
  renderInfoPanel,
  renderOtpBoxes,
  renderParagraph,
  renderSignOff,
} from './email.components';
import { buildPlainTextFooter, renderEmailLayout } from './email.layout';
import { assertSixDigitOtp, EMAIL_BRAND, EMAIL_COLORS } from './email.tokens';
import type {
  EmailBrandOptions,
  PasswordRecoveryOtpData,
  RenderedPremiumEmail,
} from './email.types';

/**
 * Template B — Password Recovery OTP (template-only for design preview & future adoption).
 * Security requirement: NEVER includes a reset-password link, reset URL, or token in email.
 */
export function buildPremiumPasswordRecoveryOtpEmail(
  data: PasswordRecoveryOtpData,
  brand?: EmailBrandOptions,
): RenderedPremiumEmail {
  const safeOtp = assertSixDigitOtp(data.otp);
  const expiryMinutes = data.expiryMinutes ?? EMAIL_BRAND.otpExpiryMinutes;
  const subject = 'Your NearKart Password Recovery Code';
  const preheader = `Use your 6-digit one-time code to reset your NearKart password. Expires in ${expiryMinutes} minutes.`;

  const contentHtml = [
    renderHeroIllustration({
      tone: 'warm',
      symbol: '🔒',
      eyebrow: 'Account Security',
      alt: 'NearKart password security lock emblem',
      imageUrl: data.heroImageUrl,
    }),
    renderHeading(
      'Reset Your Password',
      'We received a password recovery request for your NearKart account.',
    ),
    renderParagraph(`Hi ${data.recipientName},`),
    renderParagraph(
      'Enter the 6-digit one-time recovery code below inside the NearKart app to continue resetting your password. For your protection, we never send password-reset links by email.',
    ),
    renderOtpBoxes(safeOtp, 'Password Recovery Code'),
    renderInfoPanel({
      tone: 'sage',
      title: `Valid for ${expiryMinutes} minutes · Single Use`,
      body: `This recovery code expires in ${expiryMinutes} minutes and can only be used once. Requesting a new code automatically invalidates this one.`,
    }),
    renderInfoPanel({
      tone: 'error',
      title: "Didn't initiate this request?",
      body: 'If you did not ask to reset your password, ignore this email and keep your code private. Your current password remains unchanged unless this code is entered.',
    }),
    renderSignOff(),
  ].join('\n');

  const html = renderEmailLayout({
    subject,
    preheader,
    contentHtml,
    brand,
    headerAccentColor: EMAIL_COLORS.terracotta,
  });

  const text = [
    'Reset Your Password',
    '',
    `Hi ${data.recipientName},`,
    '',
    'We received a password recovery request for your NearKart account.',
    'Enter this 6-digit one-time code inside the NearKart app to continue:',
    '',
    `    ${safeOtp}`,
    '',
    `This code expires in ${expiryMinutes} minutes and can only be used once.`,
    'For your security, no password-reset link or token is included in this email.',
    '',
    "Didn't initiate this request? You can safely ignore this email — your password will remain unchanged.",
    buildPlainTextFooter(brand),
  ].join('\n');

  return {
    eventType: 'PASSWORD_RECOVERY_OTP',
    subject,
    preheader,
    html,
    text,
  };
}
