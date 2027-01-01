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
import { EMAIL_BRAND, EMAIL_COLORS } from './email.tokens';
import type {
  EmailBrandOptions,
  RenderedPremiumEmail,
  WelcomeEmailData,
} from './email.types';

/**
 * Template D — Welcome Email.
 */
export function buildPremiumWelcomeEmail(
  data: WelcomeEmailData,
  brand?: EmailBrandOptions,
): RenderedPremiumEmail {
  const subject = 'Welcome to NearKart!';
  const preheader = 'Discover, compare, and book trusted beauty and wellness services across Greater Austin.';

  const contentHtml = [
    renderHeroIllustration({
      tone: 'warm',
      symbol: '🛍',
      eyebrow: EMAIL_BRAND.footerTagline,
      alt: 'NearKart shopping bag welcome illustration',
      imageUrl: data.heroImageUrl,
    }),
    renderHeading(
      'Welcome to NearKart!',
      'Your curated guide to local beauty and wellness across Greater Austin.',
    ),
    renderParagraph(`Hi ${data.recipientName},`),
    renderParagraph(
      'We are thrilled to have you here. From restorative facials and precision haircuts to massage therapy and nail studios, NearKart helps you discover, compare, and book trusted local professionals effortlessly.',
    ),
    renderDetailsTable(
      [
        { label: '01 · Discover', value: 'Browse vetted Greater Austin studios' },
        { label: '02 · Compare', value: 'Transparent pricing & verified reviews' },
        { label: '03 · Book', value: 'Real-time availability, zero hassle' },
      ],
      'What You Can Do Next',
    ),
    renderCtaButton('Explore Now', data.exploreUrl),
    renderInfoPanel({
      tone: 'sage',
      title: 'Local Care, Elevated',
      body: 'Every studio on NearKart is manually reviewed before going live so you can book with complete confidence.',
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
    'Welcome to NearKart!',
    '',
    `Hi ${data.recipientName},`,
    '',
    'We are thrilled to have you here. Discover, compare, and book trusted beauty and wellness services across Greater Austin.',
    '',
    '01 · Discover — Browse vetted Greater Austin studios',
    '02 · Compare — Transparent pricing & verified reviews',
    '03 · Book — Real-time availability, zero hassle',
    '',
    `Explore Now: ${data.exploreUrl}`,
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
