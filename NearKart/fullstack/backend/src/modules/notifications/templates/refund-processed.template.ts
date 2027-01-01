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
  RefundProcessedData,
  RenderedPremiumEmail,
} from './email.types';

/**
 * Template H — Verified Refund Processed (NK-18).
 * Sent to the customer strictly after Stripe confirms refund status === "succeeded".
 * Never includes raw Stripe error payloads or internal provider secrets.
 */
export function buildPremiumRefundProcessedEmail(
  data: RefundProcessedData,
  brand?: EmailBrandOptions,
): RenderedPremiumEmail {
  const subject = `Refund Processed (${data.bookingNumber}) — ${data.refundAmountFormatted}`;
  const preheader = `Your refund of ${data.refundAmountFormatted} for ${data.serviceName} has been processed.`;

  const rows: DetailRow[] = [
    { label: 'Reference', value: data.bookingNumber },
    { label: 'Business', value: data.businessName },
    { label: 'Service', value: data.serviceName },
    { label: 'Original Time', value: data.appointmentDateTime },
    { label: 'Refund Amount', value: data.refundAmountFormatted, emphasize: true },
    { label: 'Currency', value: data.currency },
    { label: 'Refund Status', value: data.refundStatusLabel },
    { label: 'Refund Ref', value: data.refundReference },
  ];
  if (data.reasonLabel) {
    rows.push({ label: 'Reason', value: data.reasonLabel });
  }

  const contentHtml = [
    renderStatusLabel('Refund Processed', 'sage'),
    renderHeading('Your Refund Has Been Processed'),
    renderParagraph(
      `Hi ${data.recipientName}, your refund for booking ${data.bookingNumber} has been confirmed by our payment processor. Here is your summary:`,
      6,
    ),
    renderDetailsTable(rows),
    renderCtaButton('View Booking', data.bookingDetailsUrl),
    renderMutedNote(
      'Refunds typically appear on your original payment method within 5–10 business days depending on your bank.',
    ),
    renderSignOff(),
  ].join('\n');

  const html = renderEmailLayout({
    subject,
    preheader,
    contentHtml,
    brand,
    headerAccentColor: EMAIL_COLORS.emeraldLight,
  });

  const textLines = [
    'Your Refund Has Been Processed',
    '',
    `Hi ${data.recipientName}, your refund for booking ${data.bookingNumber} has been confirmed by our payment processor.`,
    '',
    `Reference: ${data.bookingNumber}`,
    `Business: ${data.businessName}`,
    `Service: ${data.serviceName}`,
    `Original Time: ${data.appointmentDateTime}`,
    `Refund Amount: ${data.refundAmountFormatted}`,
    `Currency: ${data.currency}`,
    `Refund Status: ${data.refundStatusLabel}`,
    `Refund Ref: ${data.refundReference}`,
  ];
  if (data.reasonLabel) {
    textLines.push(`Reason: ${data.reasonLabel}`);
  }
  textLines.push(
    '',
    `View Booking: ${data.bookingDetailsUrl}`,
    '',
    'Refunds typically appear on your original payment method within 5–10 business days depending on your bank.',
    buildPlainTextFooter(brand),
  );

  return {
    eventType: 'REFUND_PROCESSED',
    subject,
    preheader,
    html,
    text: textLines.join('\n'),
  };
}
