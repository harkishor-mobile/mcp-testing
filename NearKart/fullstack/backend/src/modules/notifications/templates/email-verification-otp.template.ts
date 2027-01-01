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
  EmailVerificationOtpData,
  RenderedPremiumEmail,
} from './email.types';

/**
 * Template A — Email Verification OTP.
 * Displays a prominent 6-digit numeric OTP in selectable individual boxes (no JS clipboard).
 */
export function buildPremiumEmailVerificationOtpEmail(
  data: EmailVerificationOtpData,
  brand?: EmailBrandOptions,
): RenderedPremiumEmail {
  const safeOtp = assertSixDigitOtp(data.otp);
  const expiryMinutes = data.expiryMinutes ?? EMAIL_BRAND.otpExpiryMinutes;
  const subject = 'Verify Your NearKart Email Address';
  const preheader = `Enter your 6-digit verification code to confirm your NearKart account. Expires in ${expiryMinutes} minutes.`;

  const contentHtml = [
    renderHeroIllustration({
      tone: 'sage',
      symbol: '✓',
      eyebrow: 'Email Verification',
      alt: 'NearKart email verification emblem',
      imageUrl: data.heroImageUrl,
    }),
    renderHeading(
      'Verify Your Email Address',
      'Welcome to NearKart — confirm your email to start booking local beauty and wellness experiences.',
    ),
    renderParagraph(`Hi ${data.recipientName},`),
    renderParagraph(
      'Thank you for joining NearKart. Please enter the 6-digit verification code below to confirm your email address and complete your account setup.',
    ),
    renderOtpBoxes(safeOtp, 'Verification Code'),
    renderInfoPanel({
      tone: 'sage',
      title: `Valid for ${expiryMinutes} minutes · Single Use`,
      body: `This code expires in ${expiryMinutes} minutes and can only be used once. Do not share this code with anyone — NearKart will never ask for it by phone or message.`,
    }),
    renderInfoPanel({
      tone: 'warm',
      title: "Didn't request this code?",
      body: 'If you did not create a NearKart account, you can safely ignore this email. No account changes will be made without verifying this address.',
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
    'Verify Your Email Address',
    '',
    `Hi ${data.recipientName},`,
    '',
    'Thank you for joining NearKart. Enter the 6-digit verification code below to confirm your email address:',
    '',
    `    ${safeOtp}`,
    '',
    `This code expires in ${expiryMinutes} minutes and can only be used once.`,
    'Do not share this code with anyone.',
    '',
    "Didn't request this code? You can safely ignore this email.",
    buildPlainTextFooter(brand),
  ].join('\n');

  return {
    eventType: 'EMAIL_VERIFICATION_OTP',
    subject,
    preheader,
    html,
    text,
  };
}
