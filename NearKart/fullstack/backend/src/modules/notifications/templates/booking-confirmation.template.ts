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
 * Template E — Booking Confirmation (reusable future template; NK-18 remains inactive).
 * Displays each booking detail once in a scannable summary table.
 */
export function buildPremiumBookingConfirmationEmail(
  data: BookingConfirmationData,
  brand?: EmailBrandOptions,
): RenderedPremiumEmail {
  const subject = `Booking Confirmed — ${data.businessName}`;
  const preheader = `${data.serviceName} on ${data.appointmentDateTime} (${data.bookingNumber}).`;

  const rows: DetailRow[] = [
    { label: 'Business', value: data.businessName },
    { label: 'Service', value: data.serviceName },
    { label: 'Date & Time', value: data.appointmentDateTime },
    { label: 'Location', value: data.businessLocation },
    { label: 'Reference', value: data.bookingNumber },
  ];
  if (data.durationLabel) {
    rows.push({ label: 'Duration', value: data.durationLabel });
  }
  if (data.totalPaidFormatted) {
    rows.push({ label: 'Total', value: data.totalPaidFormatted, emphasize: true });
  }

  const contentHtml = [
    renderStatusLabel('Booking Confirmed', 'sage'),
    renderHeading('Booking Confirmed!'),
    renderParagraph(
      `Hi ${data.recipientName}, your appointment is reserved. Here are your visit details:`,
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
    headerAccentColor: EMAIL_COLORS.luminousSage,
  });

  const textLines = [
    'Booking Confirmed!',
    '',
    `Hi ${data.recipientName}, your appointment is reserved.`,
    '',
    `Business: ${data.businessName}`,
    `Service: ${data.serviceName}`,
    `Date & Time: ${data.appointmentDateTime}`,
    `Location: ${data.businessLocation}`,
    `Reference: ${data.bookingNumber}`,
  ];
  if (data.durationLabel) {
    textLines.push(`Duration: ${data.durationLabel}`);
  }
  if (data.totalPaidFormatted) {
    textLines.push(`Total: ${data.totalPaidFormatted}`);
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
