import {
  renderHeading,
  renderMutedNote,
  renderOtpCode,
  renderOtpExpiryLine,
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
 * Minimal, clean layout: OTP displayed once as plain selectable text, zero duplicate text,
 * zero JS clipboard or misleading copy prompts.
 */
export function buildPremiumEmailVerificationOtpEmail(
  data: EmailVerificationOtpData,
  brand?: EmailBrandOptions,
): RenderedPremiumEmail {
  const safeOtp = assertSixDigitOtp(data.otp);
  const expiryMinutes = data.expiryMinutes ?? EMAIL_BRAND.otpExpiryMinutes;
  const subject = 'Verify Your NearKart Email Address';
  const preheader = `Your verification code expires in ${expiryMinutes} minutes.`;

  const contentHtml = [
    renderHeading('Verify Your Email Address'),
    renderParagraph(
      `Hi ${data.recipientName}, enter this 6-digit code to confirm your NearKart email address.`,
      0,
    ),
    renderOtpCode(safeOtp),
    renderOtpExpiryLine(expiryMinutes),
    renderMutedNote(
      "Didn't request this code? You can safely ignore this email. Never share this code with anyone.",
    ),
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
    `Hi ${data.recipientName}, enter this 6-digit code to confirm your NearKart email address:`,
    '',
    safeOtp,
    '',
    `Expires in ${expiryMinutes} minutes · Single-use code`,
    '',
    "Didn't request this code? You can safely ignore this email. Never share this code with anyone.",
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
