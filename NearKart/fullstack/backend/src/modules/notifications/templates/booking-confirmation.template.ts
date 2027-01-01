import {
  renderCtaButton,
  renderDetailsTable,
  renderHeading,
  renderMutedNote,
  renderOptionalImage,
  renderParagraph,
  renderSignOff,
  renderStatusLabel,
  type DetailRow,
} from './email.components';
import { buildPlainTextFooter, renderEmailLayout } from './email.layout';
import { EMAIL_COLORS } from './email.tokens';
import type {
  BookingConfirmationData,
  EmailBrandOptions,
  RenderedPremiumEmail,
} from './email.types';

/**
 * Template E — Booking Confirmation & Consolidated Payment Receipt (NK-18).
 * Single customer email combining appointment confirmation with verified USD payment receipt.
 */
export function buildPremiumBookingConfirmationEmail(
  data: BookingConfirmationData,
  brand?: EmailBrandOptions,
): RenderedPremiumEmail {
  const subject = `Booking Confirmed & Receipt — ${data.businessName} (${data.bookingNumber})`;
  const preheader = `${data.serviceName} on ${data.appointmentDateTime} (${data.bookingNumber}).`;

  const rows: DetailRow[] = [
    { label: 'Reference', value: data.bookingNumber },
    { label: 'Business', value: data.businessName },
    { label: 'Service', value: data.serviceName },
    { label: 'Date & Time', value: data.appointmentDateTime },
    { label: 'Location', value: data.businessLocation },
  ];
  if (data.durationLabel) {
    rows.push({ label: 'Duration', value: data.durationLabel });
  }
  if (data.totalPaidFormatted) {
    rows.push({ label: 'Amount Paid', value: data.totalPaidFormatted, emphasize: true });
  }
  if (data.currency) {
    rows.push({ label: 'Currency', value: data.currency });
  }
  if (data.paymentStatusLabel) {
    rows.push({ label: 'Payment Status', value: data.paymentStatusLabel });
  }
  if (data.paymentDate) {
    rows.push({ label: 'Payment Date', value: data.paymentDate });
  }
  if (data.transactionReference) {
    rows.push({ label: 'Transaction Ref', value: data.transactionReference });
  }

  const contentHtml = [
    renderStatusLabel('Booking Confirmed', 'sage'),
    renderHeading('Booking Confirmed!'),
    renderParagraph(
      `Hi ${data.recipientName}, your appointment is confirmed and your payment has been received. Here are your visit details and receipt:`,
      6,
    ),
    renderOptionalImage(
      data.serviceImageUrl,
      data.serviceImageAlt ?? `${data.serviceName} at ${data.businessName}`,
    ),
    renderDetailsTable(rows),
    renderCtaButton('View Booking', data.bookingDetailsUrl),
    renderMutedNote('Please arrive a few minutes early. Times are in America/Chicago.'),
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
    'Booking Confirmed!',
    '',
    `Hi ${data.recipientName}, your appointment is confirmed and your payment has been received.`,
    '',
    `Reference: ${data.bookingNumber}`,
    `Business: ${data.businessName}`,
    `Service: ${data.serviceName}`,
    `Date & Time: ${data.appointmentDateTime}`,
    `Location: ${data.businessLocation}`,
  ];
  if (data.durationLabel) {
    textLines.push(`Duration: ${data.durationLabel}`);
  }
  if (data.totalPaidFormatted) {
    textLines.push(`Amount Paid: ${data.totalPaidFormatted}`);
  }
  if (data.currency) {
    textLines.push(`Currency: ${data.currency}`);
  }
  if (data.paymentStatusLabel) {
    textLines.push(`Payment Status: ${data.paymentStatusLabel}`);
  }
  if (data.paymentDate) {
    textLines.push(`Payment Date: ${data.paymentDate}`);
  }
  if (data.transactionReference) {
    textLines.push(`Transaction Ref: ${data.transactionReference}`);
  }
  textLines.push(
    '',
    `View Booking: ${data.bookingDetailsUrl}`,
    '',
    'Please arrive a few minutes early. Times are in America/Chicago.',
    buildPlainTextFooter(brand),
  );

  return {
    eventType: 'BOOKING_CONFIRMED_CUSTOMER',
    subject,
    preheader,
    html,
    text: textLines.join('\n'),
  };
}
