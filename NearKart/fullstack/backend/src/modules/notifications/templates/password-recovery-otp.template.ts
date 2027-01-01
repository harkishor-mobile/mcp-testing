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
  PasswordRecoveryOtpData,
  RenderedPremiumEmail,
} from './email.types';

/**
 * Template B — Password Recovery OTP.
 * Security rule: NEVER includes a reset-password link, URL, or token.
 */
export function buildPremiumPasswordRecoveryOtpEmail(
  data: PasswordRecoveryOtpData,
  brand?: EmailBrandOptions,
): RenderedPremiumEmail {
  const safeOtp = assertSixDigitOtp(data.otp);
  const expiryMinutes = data.expiryMinutes ?? EMAIL_BRAND.otpExpiryMinutes;
  const subject = 'Your NearKart Password Recovery Code';
  const preheader = `Your password recovery code expires in ${expiryMinutes} minutes.`;

  const contentHtml = [
    renderHeading('Reset Your Password'),
    renderParagraph(
      `Hi ${data.recipientName}, enter this 6-digit code in NearKart to reset your password.`,
      0,
    ),
    renderOtpCode(safeOtp),
    renderOtpExpiryLine(expiryMinutes),
    renderMutedNote(
      "Didn't request a password reset? Ignore this email — your password will stay unchanged. Never share this code.",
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
    'Reset Your Password',
    '',
    `Hi ${data.recipientName}, enter this 6-digit code in NearKart to reset your password:`,
    '',
    safeOtp,
    '',
    `Expires in ${expiryMinutes} minutes · Single-use code`,
    '',
    "Didn't request a password reset? Ignore this email — your password will stay unchanged. Never share this code.",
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
