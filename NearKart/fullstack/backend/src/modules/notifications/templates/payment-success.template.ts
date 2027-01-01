import {
  renderCtaButton,
  renderDetailsTable,
  renderHeading,
  renderParagraph,
  renderSignOff,
  renderStatusLabel,
  type DetailRow,
} from './email.components';
import { buildPlainTextFooter, renderEmailLayout } from './email.layout';
import { EMAIL_COLORS } from './email.tokens';
import type {
  EmailBrandOptions,
  PaymentSuccessData,
  RenderedPremiumEmail,
} from './email.types';

/**
 * Template F — Payment Successful (reusable future template; NK-18 remains inactive).
 * Displays the amount once inside the structured receipt summary.
 */
export function buildPremiumPaymentSuccessEmail(
  data: PaymentSuccessData,
  brand?: EmailBrandOptions,
): RenderedPremiumEmail {
  const subject = `Payment Successful (${data.bookingNumber ?? data.transactionId})`;
  const preheader = 'Your NearKart payment has been processed.';

  const rows: DetailRow[] = [
    { label: 'Amount Paid', value: data.amountPaidFormatted, emphasize: true },
    { label: 'Transaction ID', value: data.transactionId },
    { label: 'Payment Date', value: data.paymentDate },
  ];
  if (data.bookingNumber) {
    rows.push({ label: 'Booking Ref', value: data.bookingNumber });
  }
  if (data.serviceName) {
    rows.push({ label: 'Service', value: data.serviceName });
  }
  if (data.businessName) {
    rows.push({ label: 'Business', value: data.businessName });
  }
  if (data.paymentMethodLabel) {
    rows.push({ label: 'Method', value: data.paymentMethodLabel });
  }

  const contentHtml = [
    renderStatusLabel('Payment Successful', 'sage'),
    renderHeading('Payment Successful'),
    renderParagraph(
      `Hi ${data.recipientName}, thank you. Here is your payment summary:`,
      6,
    ),
    renderDetailsTable(rows),
    renderCtaButton('View Payment Details', data.orderDetailsUrl),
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
    'Payment Successful',
    '',
    `Hi ${data.recipientName}, thank you. Here is your payment summary:`,
    '',
    `Amount Paid: ${data.amountPaidFormatted}`,
    `Transaction ID: ${data.transactionId}`,
    `Payment Date: ${data.paymentDate}`,
  ];
  if (data.bookingNumber) {
    textLines.push(`Booking Ref: ${data.bookingNumber}`);
  }
  if (data.serviceName) {
    textLines.push(`Service: ${data.serviceName}`);
  }
  if (data.businessName) {
    textLines.push(`Business: ${data.businessName}`);
  }
  if (data.paymentMethodLabel) {
    textLines.push(`Method: ${data.paymentMethodLabel}`);
  }
  textLines.push(
    '',
    `View Payment Details: ${data.orderDetailsUrl}`,
    buildPlainTextFooter(brand),
  );

  return {
    eventType: 'PAYMENT_SUCCESS',
    subject,
    preheader,
    html,
    text: textLines.join('\n'),
  };
}
