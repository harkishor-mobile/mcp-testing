import {
  renderCtaButton,
  renderDetailsTable,
  renderHeading,
  renderHeroIllustration,
  renderInfoPanel,
  renderParagraph,
  renderServiceShowcaseCard,
  renderSignOff,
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
 * Template E — Booking Confirmation (reusable template; does NOT activate NK-18 triggers).
 */
export function buildPremiumBookingConfirmationEmail(
  data: BookingConfirmationData,
  brand?: EmailBrandOptions,
): RenderedPremiumEmail {
  const subject = `Booking Confirmed! (${data.bookingNumber}) — ${data.businessName}`;
  const preheader = `Your ${data.serviceName} appointment at ${data.businessName} is confirmed for ${data.appointmentDateTime}.`;

  const detailRows: DetailRow[] = [
    { label: 'Booking Reference', value: data.bookingNumber },
    { label: 'Service', value: data.serviceName },
    { label: 'Date & Time', value: data.appointmentDateTime },
    { label: 'Business', value: data.businessName },
    { label: 'Location', value: data.businessLocation },
  ];
  if (data.durationLabel) {
    detailRows.push({ label: 'Duration', value: data.durationLabel });
  }
  if (data.totalPaidFormatted) {
    detailRows.push({ label: 'Total Paid', value: data.totalPaidFormatted, emphasize: true });
  }

  const contentHtml = [
    renderHeroIllustration({
      tone: 'sage',
      symbol: '✓',
      eyebrow: 'Reservation Confirmed',
      alt: 'Booking confirmed checkmark emblem',
    }),
    renderHeading(
      'Booking Confirmed!',
      `We're looking forward to seeing you at ${data.businessName}.`,
    ),
    renderParagraph(`Hi ${data.recipientName},`),
    renderParagraph(
      'Your appointment is officially reserved. Keep this confirmation handy — all of your visit details are listed below.',
    ),
    renderServiceShowcaseCard({
      imageUrl: data.serviceImageUrl,
      imageAlt: data.serviceImageAlt ?? `${data.serviceName} at ${data.businessName}`,
      businessName: data.businessName,
      serviceName: data.serviceName,
      location: data.businessLocation,
    }),
    renderDetailsTable(detailRows, 'Appointment Summary'),
    renderCtaButton('View Booking Details', data.bookingDetailsUrl),
    renderInfoPanel({
      tone: 'warm',
      title: 'Need to reschedule or cancel?',
      body: 'Please arrive 5–10 minutes early. Cancellation eligibility follows the studio policy displayed on your booking details page (America/Chicago time).',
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
    'Booking Confirmed!',
    '',
    `Hi ${data.recipientName},`,
    '',
    `Your appointment at ${data.businessName} is confirmed.`,
    '',
    `Booking Reference: ${data.bookingNumber}`,
    `Service: ${data.serviceName}`,
    `Date & Time: ${data.appointmentDateTime}`,
    `Business: ${data.businessName}`,
    `Location: ${data.businessLocation}`,
  ];
  if (data.durationLabel) {
    textLines.push(`Duration: ${data.durationLabel}`);
  }
  if (data.totalPaidFormatted) {
    textLines.push(`Total Paid: ${data.totalPaidFormatted}`);
  }
  textLines.push(
    '',
    `View Booking Details: ${data.bookingDetailsUrl}`,
    '',
    'Please arrive 5-10 minutes early. All times are listed in America/Chicago.',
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
