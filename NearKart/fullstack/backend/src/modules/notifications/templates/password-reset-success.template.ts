import {
  renderCtaButton,
  renderHeading,
  renderHelpNote,
  renderParagraph,
  renderSignOff,
} from './email.components';
import { buildPlainTextFooter, renderEmailLayout } from './email.layout';
import { EMAIL_BRAND, EMAIL_COLORS } from './email.tokens';
import type {
  EmailBrandOptions,
  PasswordResetSuccessData,
  RenderedPremiumEmail,
} from './email.types';

/**
 * Template C — Password Reset Successful.
 */
export function buildPremiumPasswordResetSuccessEmail(
  data: PasswordResetSuccessData,
  brand?: EmailBrandOptions,
): RenderedPremiumEmail {
  const subject = 'Your NearKart password has been updated';
  const preheader = 'Your password change is complete. You can sign in now.';

  const confirmMessage = data.completedAtLabel
    ? `Your NearKart password was updated on ${data.completedAtLabel}, and other active sessions were signed out.`
    : 'Your NearKart password has been updated, and other active sessions were signed out.';

  const securityNote =
    "Didn't make this change? Reset your password and secure your email account right away. Need help?";

  const contentHtml = [
    renderHeading('Your password has been updated.'),
    renderParagraph(`Hi ${data.recipientName},`),
    renderParagraph(confirmMessage, 0),
    renderCtaButton('Go to Login', data.loginUrl),
    renderHelpNote(securityNote, brand?.helpUrl, '.', 20),
    renderSignOff(),
  ].join('\n');

  const html = renderEmailLayout({
    subject,
    preheader,
    contentHtml,
    brand,
    headerAccentColor: EMAIL_COLORS.emeraldLight,
  });

  const text = [
    'Your password has been updated.',
    '',
    `Hi ${data.recipientName},`,
    '',
    confirmMessage,
    '',
    `Go to Login: ${data.loginUrl}`,
    '',
    `${securityNote} ${brand?.helpUrl ?? EMAIL_BRAND.helpLinkLabel}`,
    buildPlainTextFooter(brand),
  ].join('\n');

  return {
    eventType: 'PASSWORD_RESET_SUCCESS',
    subject,
    preheader,
    html,
    text,
  };
}
