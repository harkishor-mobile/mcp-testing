import {
  renderCtaButton,
  renderDetailsTable,
  renderHeading,
  renderHeroIllustration,
  renderInfoPanel,
  renderParagraph,
  renderSignOff,
} from './email.components';
import { buildPlainTextFooter, renderEmailLayout } from './email.layout';
import { EMAIL_COLORS } from './email.tokens';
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
  const subject = 'Password Reset Successful — NearKart';
  const preheader = 'Your NearKart password has been updated. You can now sign in with your new password.';
  const supportEmail = data.supportEmail ?? brand?.supportEmail;

  const summaryRows = data.completedAtLabel
    ? [{ label: 'Updated On', value: data.completedAtLabel }]
    : [];

  const securityBody = supportEmail
    ? `If you did not perform this password reset, please contact our team immediately at ${supportEmail} and secure your email account.`
    : 'If you did not perform this password reset, please contact NearKart Support immediately and secure your email account.';

  const contentHtml = [
    renderHeroIllustration({
      tone: 'sage',
      symbol: '✓',
      eyebrow: 'Security Confirmed',
      alt: 'Password reset completed emblem',
      imageUrl: data.heroImageUrl,
    }),
    renderHeading(
      'Password Reset Successful!',
      'Your NearKart account password has been changed securely.',
    ),
    renderParagraph(`Hi ${data.recipientName},`),
    renderParagraph(
      'Your password has been updated and previous active sessions have been signed out for your protection. Use your new password to sign back in whenever you are ready.',
    ),
    renderDetailsTable(summaryRows, 'Security Update'),
    renderCtaButton('Go to Login', data.loginUrl),
    renderInfoPanel({
      tone: 'error',
      title: "Didn't make this change?",
      body: securityBody,
    }),
    renderSignOff(),
  ].join('\n');

  const html = renderEmailLayout({
    subject,
    preheader,
    contentHtml,
    brand,
    headerAccentColor: EMAIL_COLORS.luminousSage,
  });

  const textLines = [
    'Password Reset Successful!',
    '',
    `Hi ${data.recipientName},`,
    '',
    'Your NearKart password has been updated and previous active sessions have been signed out for your protection.',
  ];
  if (data.completedAtLabel) {
    textLines.push('', `Updated On: ${data.completedAtLabel}`);
  }
  textLines.push(
    '',
    `Go to Login: ${data.loginUrl}`,
    '',
    `Didn't make this change? ${securityBody}`,
    buildPlainTextFooter(brand),
  );

  return {
    eventType: 'PASSWORD_RESET_SUCCESS',
    subject,
    preheader,
    html,
    text: textLines.join('\n'),
  };
}
