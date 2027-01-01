import {
  renderCtaButton,
  renderHeading,
  renderParagraph,
  renderSignOff,
} from './email.components';
import { buildPlainTextFooter, renderEmailLayout } from './email.layout';
import { EMAIL_COLORS } from './email.tokens';
import type {
  EmailBrandOptions,
  RenderedPremiumEmail,
  WelcomeEmailData,
} from './email.types';

/**
 * Template D — Welcome Email.
 * Simple, friendly greeting with a single clear CTA.
 */
export function buildPremiumWelcomeEmail(
  data: WelcomeEmailData,
  brand?: EmailBrandOptions,
): RenderedPremiumEmail {
  const subject = 'Welcome to NearKart!';
  const preheader = 'Discover and book trusted local beauty and wellness studios in Greater Austin.';

  const contentHtml = [
    renderHeading('Welcome to NearKart!'),
    renderParagraph(`Hi ${data.recipientName},`),
    renderParagraph(
      'We are glad you are here. Discover, compare, and book trusted local beauty and wellness services across Greater Austin.',
      0,
    ),
    renderCtaButton('Explore NearKart', data.exploreUrl),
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
    'Welcome to NearKart!',
    '',
    `Hi ${data.recipientName},`,
    '',
    'We are glad you are here. Discover, compare, and book trusted local beauty and wellness services across Greater Austin.',
    '',
    `Explore NearKart: ${data.exploreUrl}`,
    buildPlainTextFooter(brand),
  ].join('\n');

  return {
    eventType: 'WELCOME',
    subject,
    preheader,
    html,
    text,
  };
}
