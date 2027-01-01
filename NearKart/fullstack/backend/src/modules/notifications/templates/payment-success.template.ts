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
  PaymentSuccessData,
  RenderedPremiumEmail,
} from './email.types';

/**
 * Template F — Payment Successful (reusable template; does NOT activate NK-18 triggers).
 */
export function buildPremiumPaymentSuccessEmail(
  data: PaymentSuccessData,
  brand?: EmailBrandOptions,
): RenderedPremiumEmail {
  const subject = `Payment Successful — ${data.amountPaidFormatted}`;
  const preheader = `We received your payment of ${data.amountPaidFormatted} on ${data.paymentDate}. Transaction ID: ${data.transactionId}.`;

  const detailRows: DetailRow[] = [
    { label: 'Amount Paid', value: data.amountPaidFormatted, emphasize: true },
    { label: 'Transaction ID', value: data.transactionId },
    { label: 'Payment Date', value: data.paymentDate },
  ];
  if (data.paymentMethodLabel) {
    detailRows.push({ label: 'Payment Method', value: data.paymentMethodLabel });
  }
  if (data.bookingNumber) {
    detailRows.push({ label: 'Booking Reference', value: data.bookingNumber });
  }
  if (data.serviceName) {
    detailRows.push({ label: 'Service', value: data.serviceName });
  }
  if (data.businessName) {
    detailRows.push({ label: 'Studio', value: data.businessName });
  }

  const contentHtml = [
    renderHeroIllustration({
      tone: 'sage',
      symbol: '✓',
      eyebrow: 'Payment Received',
      alt: 'Payment successful confirmation emblem',
      imageUrl: data.heroImageUrl,
    }),
    renderHeading(
      'Payment Successful!',
      `Thank you — your payment of ${data.amountPaidFormatted} has been received.`,
    ),
    renderParagraph(`Hi ${data.recipientName},`),
    renderParagraph(
      'This email confirms that your payment processed cleanly. Below is a summary for your personal records.',
    ),
    renderDetailsTable(detailRows, 'Payment Receipt'),
    renderCtaButton('View Order Details', data.orderDetailsUrl),
    renderInfoPanel({
      tone: 'sage',
      title: 'Processed Securely',
      body: 'Payments are processed through Stripe. NearKart never stores your full card number on our servers.',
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
    'Payment Successful!',
    '',
    `Hi ${data.recipientName},`,
    '',
    `Your payment of ${data.amountPaidFormatted} has been processed successfully.`,
    '',
    `Amount Paid: ${data.amountPaidFormatted}`,
    `Transaction ID: ${data.transactionId}`,
    `Payment Date: ${data.paymentDate}`,
  ];
  if (data.paymentMethodLabel) {
    textLines.push(`Payment Method: ${data.paymentMethodLabel}`);
  }
  if (data.bookingNumber) {
    textLines.push(`Booking Reference: ${data.bookingNumber}`);
  }
  if (data.serviceName) {
    textLines.push(`Service: ${data.serviceName}`);
  }
  if (data.businessName) {
    textLines.push(`Studio: ${data.businessName}`);
  }
  textLines.push('', `View Order Details: ${data.orderDetailsUrl}`, buildPlainTextFooter(brand));

  return {
    eventType: 'PAYMENT_SUCCESS',
    subject,
    preheader,
    html,
    text: textLines.join('\n'),
  };
}
