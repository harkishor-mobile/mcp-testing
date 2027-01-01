import {
  buildPlainTextFooter,
  buildPremiumBookingConfirmationEmail,
  buildPremiumEmailVerificationOtpEmail,
  buildPremiumPasswordRecoveryOtpEmail,
  buildPremiumPasswordResetSuccessEmail,
  buildPremiumPaymentFailedEmail,
  buildPremiumRefundProcessedEmail,
  buildPremiumWelcomeEmail,
  EMAIL_COLORS,
  renderDetailsTable,
  renderEmailLayout,
  renderHeading,
  renderMutedNote,
  renderParagraph,
  renderSignOff,
  renderStatusLabel,
  type DetailRow,
  type EmailBrandOptions,
} from './templates';

export interface RenderedEmailTemplate {
  eventType: string;
  subject: string;
  html: string;
  text: string;
}

export interface BookingEmailContext {
  recipientName: string;
  businessName: string;
  serviceName: string;
  bookingNumber: string;
  appointmentLocalTime: string;
  totalFormatted: string;
  businessLocation?: string;
  durationLabel?: string;
  currency?: string;
  paymentStatusLabel?: string;
  transactionReference?: string;
  paymentDate?: string;
  bookingDetailsUrl?: string;
  serviceImageUrl?: string;
  retryUrl?: string;
  supportEmail?: string;
  refundFormatted?: string;
  refundReference?: string;
  refundStatusLabel?: string;
  refundQueuedForRetry?: boolean;
  reason?: string;
}

function buildCompactBookingNotice(params: {
  eventType: string;
  subject: string;
  preheader: string;
  tone: 'sage' | 'warm' | 'error';
  statusLabel: string;
  heading: string;
  recipientName: string;
  intro: string;
  rows: DetailRow[];
  note?: string;
  brand?: EmailBrandOptions;
}): RenderedEmailTemplate {
  const contentHtml = [
    renderStatusLabel(params.statusLabel, params.tone),
    renderHeading(params.heading),
    renderParagraph(`Hi ${params.recipientName}, ${params.intro}`, 6),
    renderDetailsTable(params.rows),
    params.note ? renderMutedNote(params.note) : '',
    renderSignOff(),
  ].join('\n');

  const html = renderEmailLayout({
    subject: params.subject,
    preheader: params.preheader,
    contentHtml,
    brand: params.brand,
    headerAccentColor:
      params.tone === 'error'
        ? EMAIL_COLORS.errorAccent
        : params.tone === 'sage'
          ? EMAIL_COLORS.luminousSage
          : EMAIL_COLORS.terracotta,
  });

  const text = [
    params.heading,
    '',
    `Hi ${params.recipientName}, ${params.intro}`,
    '',
    ...params.rows.filter((r) => r.value.trim().length > 0).map((r) => `${r.label}: ${r.value}`),
    ...(params.note ? ['', params.note] : []),
    buildPlainTextFooter(params.brand),
  ].join('\n');

  return {
    eventType: params.eventType,
    subject: params.subject,
    html,
    text,
  };
}

export function buildWelcomeEmail(
  firstName: string,
  appUrl: string,
  brand?: EmailBrandOptions,
): RenderedEmailTemplate {
  const rendered = buildPremiumWelcomeEmail(
    { recipientName: firstName, exploreUrl: appUrl },
    brand,
  );
  return {
    eventType: rendered.eventType,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
  };
}

export function buildEmailVerificationOtpEmail(
  firstName: string,
  otp: string,
  brand?: EmailBrandOptions,
): RenderedEmailTemplate {
  const rendered = buildPremiumEmailVerificationOtpEmail(
    { recipientName: firstName, otp, expiryMinutes: 15 },
    brand,
  );
  return {
    eventType: rendered.eventType,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
  };
}

/**
 * Password Recovery OTP email — strictly NO reset link, URL, or token.
 */
export function buildPasswordRecoveryOtpEmail(
  firstName: string,
  otp: string,
  brand?: EmailBrandOptions,
): RenderedEmailTemplate {
  const rendered = buildPremiumPasswordRecoveryOtpEmail(
    { recipientName: firstName, otp, expiryMinutes: 15 },
    brand,
  );
  return {
    eventType: rendered.eventType,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
  };
}

export function buildPasswordResetSuccessEmail(
  firstName: string,
  loginUrl: string,
  completedAtLabel?: string,
  brand?: EmailBrandOptions,
): RenderedEmailTemplate {
  const rendered = buildPremiumPasswordResetSuccessEmail(
    {
      recipientName: firstName,
      loginUrl,
      completedAtLabel,
      supportEmail: brand?.supportEmail,
    },
    brand,
  );
  return {
    eventType: rendered.eventType,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
  };
}

export function buildBookingConfirmedCustomerEmail(
  ctx: BookingEmailContext,
  brand?: EmailBrandOptions,
): RenderedEmailTemplate {
  const rendered = buildPremiumBookingConfirmationEmail(
    {
      recipientName: ctx.recipientName,
      bookingNumber: ctx.bookingNumber,
      serviceName: ctx.serviceName,
      businessName: ctx.businessName,
      businessLocation: ctx.businessLocation ?? 'Greater Austin, TX',
      appointmentDateTime: ctx.appointmentLocalTime,
      durationLabel: ctx.durationLabel,
      totalPaidFormatted: ctx.totalFormatted,
      currency: ctx.currency ?? 'USD',
      paymentStatusLabel: ctx.paymentStatusLabel ?? 'Paid',
      transactionReference: ctx.transactionReference,
      paymentDate: ctx.paymentDate,
      bookingDetailsUrl:
        ctx.bookingDetailsUrl ?? brand?.appUrl ?? 'https://nearkart.app/dashboard',
      serviceImageUrl: ctx.serviceImageUrl,
    },
    brand,
  );
  return {
    eventType: rendered.eventType,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
  };
}

export function buildBookingConfirmedOwnerEmail(
  ctx: BookingEmailContext,
  brand?: EmailBrandOptions,
): RenderedEmailTemplate {
  return buildCompactBookingNotice({
    eventType: 'BOOKING_CONFIRMED_OWNER',
    subject: `New booking (${ctx.bookingNumber}) — ${ctx.serviceName}`,
    preheader: `${ctx.serviceName} booked for ${ctx.appointmentLocalTime}.`,
    tone: 'sage',
    statusLabel: 'New Booking',
    heading: 'New Confirmed Booking',
    recipientName: ctx.recipientName,
    intro: `a new appointment has been confirmed for ${ctx.businessName}.`,
    rows: [
      { label: 'Reference', value: ctx.bookingNumber },
      { label: 'Service', value: ctx.serviceName },
      { label: 'Date & Time', value: ctx.appointmentLocalTime },
      { label: 'Amount', value: ctx.totalFormatted, emphasize: true },
    ],
    brand,
  });
}

export function buildBookingCancelledCustomerEmail(
  ctx: BookingEmailContext,
  brand?: EmailBrandOptions,
): RenderedEmailTemplate {
  const rows: DetailRow[] = [
    { label: 'Reference', value: ctx.bookingNumber },
    { label: 'Service', value: ctx.serviceName },
    { label: 'Original Time', value: ctx.appointmentLocalTime },
  ];
  if (ctx.refundFormatted) {
    rows.push({ label: 'Refund', value: ctx.refundFormatted, emphasize: true });
  }
  if (ctx.reason) {
    rows.push({ label: 'Reason', value: ctx.reason });
  }
  return buildCompactBookingNotice({
    eventType: 'BOOKING_CANCELLED_CUSTOMER',
    subject: `Booking cancelled (${ctx.bookingNumber})`,
    preheader: `Your appointment at ${ctx.businessName} has been cancelled.`,
    tone: 'warm',
    statusLabel: 'Cancelled',
    heading: 'Booking Cancelled',
    recipientName: ctx.recipientName,
    intro: `your ${ctx.serviceName} appointment at ${ctx.businessName} has been cancelled.`,
    rows,
    brand,
  });
}

export function buildBookingCancelledOwnerEmail(
  ctx: BookingEmailContext,
  brand?: EmailBrandOptions,
): RenderedEmailTemplate {
  const rows: DetailRow[] = [
    { label: 'Reference', value: ctx.bookingNumber },
    { label: 'Service', value: ctx.serviceName },
    { label: 'Original Time', value: ctx.appointmentLocalTime },
  ];
  if (ctx.reason) {
    rows.push({ label: 'Reason', value: ctx.reason });
  }
  return buildCompactBookingNotice({
    eventType: 'BOOKING_CANCELLED_OWNER',
    subject: `Booking cancelled (${ctx.bookingNumber}) — ${ctx.serviceName}`,
    preheader: `Booking ${ctx.bookingNumber} was cancelled.`,
    tone: 'warm',
    statusLabel: 'Cancelled',
    heading: 'A Booking Was Cancelled',
    recipientName: ctx.recipientName,
    intro: `booking ${ctx.bookingNumber} has been cancelled and released from your calendar.`,
    rows,
    brand,
  });
}

export function buildPaymentFailedEmail(
  ctx: BookingEmailContext,
  brand?: EmailBrandOptions,
): RenderedEmailTemplate {
  const rendered = buildPremiumPaymentFailedEmail(
    {
      recipientName: ctx.recipientName,
      retryUrl: ctx.retryUrl,
      supportEmail: ctx.supportEmail ?? brand?.supportEmail ?? 'support@nearkart.app',
      amountAttemptedFormatted: ctx.totalFormatted,
      bookingNumber: ctx.bookingNumber,
      serviceName: ctx.serviceName,
      businessName: ctx.businessName,
    },
    brand,
  );
  return {
    eventType: rendered.eventType,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
  };
}

export function buildBookingExpiredEmail(
  ctx: BookingEmailContext,
  brand?: EmailBrandOptions,
): RenderedEmailTemplate {
  return buildCompactBookingNotice({
    eventType: 'BOOKING_EXPIRED',
    subject: `Booking hold expired (${ctx.bookingNumber})`,
    preheader: `Your unpaid hold for ${ctx.serviceName} expired before payment completed.`,
    tone: 'warm',
    statusLabel: 'Expired',
    heading: 'Booking Hold Expired',
    recipientName: ctx.recipientName,
    intro: 'your unpaid hold expired before payment completed. No charge was made.',
    rows: [
      { label: 'Reference', value: ctx.bookingNumber },
      { label: 'Business', value: ctx.businessName },
      { label: 'Service', value: ctx.serviceName },
      { label: 'Slot Time', value: ctx.appointmentLocalTime },
    ],
    brand,
  });
}

export function buildLatePaymentRefundEmail(
  ctx: BookingEmailContext,
  brand?: EmailBrandOptions,
): RenderedEmailTemplate {
  const refundAmount = ctx.refundFormatted ?? ctx.totalFormatted;
  if (ctx.refundQueuedForRetry) {
    return buildCompactBookingNotice({
      eventType: 'LATE_PAYMENT_REFUND',
      subject: `Refund queued for retry (${ctx.bookingNumber})`,
      preheader: `We received your late payment and queued a full refund of ${refundAmount} for automatic retry.`,
      tone: 'warm',
      statusLabel: 'Refund Pending',
      heading: 'Full Refund Queued',
      recipientName: ctx.recipientName,
      intro: `your payment arrived after booking ${ctx.bookingNumber} had already expired or been cancelled. We queued a full refund for automatic retry and will email you once our payment processor confirms it.`,
      rows: [
        { label: 'Reference', value: ctx.bookingNumber },
        { label: 'Business', value: ctx.businessName },
        { label: 'Refund Amount', value: refundAmount, emphasize: true },
        { label: 'Currency', value: ctx.currency ?? 'USD' },
        { label: 'Status', value: 'Queued for retry' },
      ],
      note: 'No action is needed from you. You will receive a confirmation email once Stripe finishes processing the refund.',
      brand,
    });
  }

  return buildCompactBookingNotice({
    eventType: 'LATE_PAYMENT_REFUND',
    subject: `Automatic full refund initiated (${ctx.bookingNumber})`,
    preheader: `A full refund of ${refundAmount} has been initiated.`,
    tone: 'sage',
    statusLabel: 'Refund Initiated',
    heading: 'Full Refund Initiated',
    recipientName: ctx.recipientName,
    intro: `your payment arrived after booking ${ctx.bookingNumber} had already expired or been cancelled. We initiated a full refund.`,
    rows: [
      { label: 'Reference', value: ctx.bookingNumber },
      { label: 'Business', value: ctx.businessName },
      { label: 'Refund Amount', value: refundAmount, emphasize: true },
      { label: 'Currency', value: ctx.currency ?? 'USD' },
      { label: 'Status', value: 'Initiated' },
    ],
    note: 'We will send a confirmation once Stripe finishes processing the refund. Refunds typically appear within 5–10 business days.',
    brand,
  });
}

export function buildRefundProcessedEmail(
  ctx: BookingEmailContext,
  brand?: EmailBrandOptions,
): RenderedEmailTemplate {
  const rendered = buildPremiumRefundProcessedEmail(
    {
      recipientName: ctx.recipientName,
      bookingNumber: ctx.bookingNumber,
      businessName: ctx.businessName,
      serviceName: ctx.serviceName,
      appointmentDateTime: ctx.appointmentLocalTime,
      refundAmountFormatted: ctx.refundFormatted ?? ctx.totalFormatted,
      currency: ctx.currency ?? 'USD',
      refundStatusLabel: ctx.refundStatusLabel ?? 'Refunded',
      refundReference: ctx.refundReference ?? ctx.bookingNumber,
      bookingDetailsUrl:
        ctx.bookingDetailsUrl ?? brand?.appUrl ?? 'https://nearkart.app/dashboard',
      reasonLabel: ctx.reason,
    },
    brand,
  );
  return {
    eventType: rendered.eventType,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
  };
}
