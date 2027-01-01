import {
  renderCtaButton,
  renderDetailsTable,
  renderHeading,
  renderMutedNote,
  renderParagraph,
  renderSignOff,
  renderStatusLabel,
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
 * Template G — Payment Failed (reusable future template; NK-18 remains inactive).
 * Never exposes sensitive payment details or internal error messages.
 * Renders "Try Again" ONLY when a valid retryUrl is supplied.
 */
export function buildPremiumPaymentFailedEmail(
  data: PaymentFailedData,
  brand?: EmailBrandOptions,
): RenderedPremiumEmail {
  const subject = data.bookingNumber
    ? `Payment could not be completed (${data.bookingNumber})`
    : 'Payment could not be completed';
  const preheader = 'Please check your payment details and try again.';

  const rows: DetailRow[] = [];
  if (data.bookingNumber) {
    rows.push({ label: 'Booking Ref', value: data.bookingNumber });
  }
  if (data.businessName) {
    rows.push({ label: 'Business', value: data.businessName });
  }
  if (data.serviceName) {
    rows.push({ label: 'Service', value: data.serviceName });
  }
  if (data.amountAttemptedFormatted) {
    rows.push({ label: 'Amount', value: data.amountAttemptedFormatted, emphasize: true });
  }

  const nextStep = data.retryUrl
    ? 'Please check your payment method or try a different card to finish your booking.'
    : 'Please contact support if you still need help completing this booking.';

  const contentHtml = [
    renderStatusLabel('Payment Issue', 'error'),
    renderHeading('Payment could not be completed.'),
    renderParagraph(
      `Hi ${data.recipientName}, we were unable to process your payment. No charge was finalized. ${nextStep}`,
      6,
    ),
    renderDetailsTable(rows),
    renderCtaButton('Try Again', data.retryUrl),
    renderMutedNote(
      `Need help? Contact us at ${data.supportEmail}${data.bookingNumber ? ` and mention ${data.bookingNumber}` : ''}.`,
      18,
    ),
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
    'Payment could not be completed.',
    '',
    `Hi ${data.recipientName}, we were unable to process your payment. No charge was finalized.`,
    nextStep,
  ];
  if (data.bookingNumber) {
    textLines.push('', `Booking Ref: ${data.bookingNumber}`);
  }
  if (data.businessName) {
    textLines.push(`Business: ${data.businessName}`);
  }
  if (data.serviceName) {
    textLines.push(`Service: ${data.serviceName}`);
  }
  if (data.amountAttemptedFormatted) {
    textLines.push(`Amount: ${data.amountAttemptedFormatted}`);
  }
  if (data.retryUrl) {
    textLines.push('', `Try Again: ${data.retryUrl}`);
  }
  textLines.push(
    '',
    `Need help? Contact ${data.supportEmail}${data.bookingNumber ? ` and mention ${data.bookingNumber}` : ''}.`,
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
