import {
  renderCtaButton,
  renderDetailsTable,
  renderHeading,
  renderHeroIllustration,
  renderInfoPanel,
  renderParagraph,
  renderSignOff,
  type DetailRow,
} from './email.components';
import { buildPlainTextFooter, renderEmailLayout } from './email.layout';
import { EMAIL_COLORS } from './email.tokens';
import type {
  EmailBrandOptions,
  PaymentFailedData,
  RenderedPremiumEmail,
} from './email.types';

/**
 * Template G — Payment Failed (reusable template; does NOT activate NK-18 triggers).
 */
export function buildPremiumPaymentFailedEmail(
  data: PaymentFailedData,
  brand?: EmailBrandOptions,
): RenderedPremiumEmail {
  const subject = data.bookingNumber
    ? `Payment Failed for Booking ${data.bookingNumber}`
    : 'Action Needed: Payment Failed — NearKart';
  const preheader = "We couldn't complete your payment. No charge was finalized — please try again.";

  const detailRows: DetailRow[] = [];
  if (data.bookingNumber) {
    detailRows.push({ label: 'Booking Reference', value: data.bookingNumber });
  }
  if (data.serviceName) {
    detailRows.push({ label: 'Service', value: data.serviceName });
  }
  if (data.businessName) {
    detailRows.push({ label: 'Studio', value: data.businessName });
  }
  if (data.amountAttemptedFormatted) {
    detailRows.push({
      label: 'Attempted Amount',
      value: data.amountAttemptedFormatted,
      emphasize: true,
    });
  }
  if (data.failureSummary) {
    detailRows.push({ label: 'Status', value: data.failureSummary });
  }

  const contentHtml = [
    renderHeroIllustration({
      tone: 'error',
      symbol: '!',
      eyebrow: 'Payment Attention Needed',
      alt: 'Payment failed alert emblem',
      imageUrl: data.heroImageUrl,
    }),
    renderHeading(
      'Payment Failed',
      "We weren't able to process your payment just now — no worries, it happens.",
    ),
    renderParagraph(`Hi ${data.recipientName},`),
    renderParagraph(
      'Your card issuer or bank declined this payment attempt, so your order was not completed. Please double-check your payment details or try a different card to finish up.',
    ),
    renderDetailsTable(detailRows, 'Attempt Summary'),
    renderCtaButton('Try Again', data.retryUrl),
    renderInfoPanel({
      tone: 'warm',
      title: 'Need a hand?',
      body: `If the issue keeps happening, contact our support team at ${data.supportEmail} and we will help you right away. Include your booking reference if available.`,
    }),
    renderSignOff(),
  ].join('\n');

  const html = renderEmailLayout({
    subject,
    preheader,
    contentHtml,
    brand: { ...brand, supportEmail: data.supportEmail },
    headerAccentColor: EMAIL_COLORS.errorAccent,
  });

  const textLines = [
    'Payment Failed',
    '',
    `Hi ${data.recipientName},`,
    '',
    "We weren't able to process your payment attempt. Please double-check your card details or try another payment method.",
  ];
  if (data.bookingNumber) {
    textLines.push('', `Booking Reference: ${data.bookingNumber}`);
  }
  if (data.serviceName) {
    textLines.push(`Service: ${data.serviceName}`);
  }
  if (data.businessName) {
    textLines.push(`Studio: ${data.businessName}`);
  }
  if (data.amountAttemptedFormatted) {
    textLines.push(`Attempted Amount: ${data.amountAttemptedFormatted}`);
  }
  if (data.failureSummary) {
    textLines.push(`Status: ${data.failureSummary}`);
  }
  textLines.push(
    '',
    `Try Again: ${data.retryUrl}`,
    '',
    `Need help? Contact Support at ${data.supportEmail}.`,
    buildPlainTextFooter({ ...brand, supportEmail: data.supportEmail }),
  );

  return {
    eventType: 'PAYMENT_FAILED',
    subject,
    preheader,
    html,
    text: textLines.join('\n'),
  };
}
