import {
  buildPlainTextFooter,
  buildPremiumBookingConfirmationEmail,
  buildPremiumEmailVerificationOtpEmail,
  buildPremiumPasswordRecoveryOtpEmail,
  buildPremiumPasswordResetSuccessEmail,
  buildPremiumPaymentFailedEmail,
  buildPremiumWelcomeEmail,
  EMAIL_COLORS,
  renderDetailsTable,
  renderEmailLayout,
  renderHeading,
  renderHeroIllustration,
  renderInfoPanel,
  renderParagraph,
  renderSignOff,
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
  bookingDetailsUrl?: string;
  serviceImageUrl?: string;
  retryUrl?: string;
  supportEmail?: string;
  refundFormatted?: string;
  reason?: string;
}

function buildEditorialBookingNotice(params: {
  eventType: string;
  subject: string;
  preheader: string;
  tone: 'sage' | 'warm' | 'error';
  symbol: string;
  eyebrow: string;
  heading: string;
  subtitle: string;
  recipientName: string;
  intro: string;
  rows: DetailRow[];
  panel?: { tone: 'sage' | 'warm' | 'error'; title: string; body: string };
  brand?: EmailBrandOptions;
}): RenderedEmailTemplate {
  const contentHtml = [
    renderHeroIllustration({
      tone: params.tone,
      symbol: params.symbol,
      eyebrow: params.eyebrow,
      alt: params.heading,
    }),
    renderHeading(params.heading, params.subtitle),
    renderParagraph(`Hi ${params.recipientName},`),
    renderParagraph(params.intro),
    renderDetailsTable(params.rows, 'Booking Details'),
    params.panel ? renderInfoPanel(params.panel) : '',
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
    `Hi ${params.recipientName},`,
    '',
    params.intro,
    '',
    ...params.rows.filter((r) => r.value.trim().length > 0).map((r) => `${r.label}: ${r.value}`),
    ...(params.panel ? ['', `${params.panel.title}: ${params.panel.body}`] : []),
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
      totalPaidFormatted: ctx.totalFormatted,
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
  return buildEditorialBookingNotice({
    eventType: 'BOOKING_CONFIRMED_OWNER',
    subject: `New booking (${ctx.bookingNumber}) — ${ctx.serviceName}`,
    preheader: `New confirmed booking for ${ctx.serviceName} on ${ctx.appointmentLocalTime}.`,
    tone: 'sage',
    symbol: '✓',
    eyebrow: 'Studio Notification',
    heading: 'New Confirmed Booking',
    subtitle: `A customer reserved ${ctx.serviceName} at ${ctx.businessName}.`,
    recipientName: ctx.recipientName,
    intro: `A new booking has been confirmed for ${ctx.businessName}. Review the appointment summary below.`,
    rows: [
      { label: 'Reference', value: ctx.bookingNumber },
      { label: 'Service', value: ctx.serviceName },
      { label: 'When', value: ctx.appointmentLocalTime },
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
  return buildEditorialBookingNotice({
    eventType: 'BOOKING_CANCELLED_CUSTOMER',
    subject: `Booking cancelled (${ctx.bookingNumber})`,
    preheader: `Your appointment at ${ctx.businessName} has been cancelled.`,
    tone: 'warm',
    symbol: '×',
    eyebrow: 'Booking Cancelled',
    heading: 'Booking Cancelled',
    subtitle: `Your appointment at ${ctx.businessName} has been cancelled.`,
    recipientName: ctx.recipientName,
    intro: `This confirms the cancellation of your ${ctx.serviceName} appointment.`,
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
  return buildEditorialBookingNotice({
    eventType: 'BOOKING_CANCELLED_OWNER',
    subject: `Booking cancelled (${ctx.bookingNumber}) — ${ctx.serviceName}`,
    preheader: `Booking ${ctx.bookingNumber} was cancelled.`,
    tone: 'warm',
    symbol: '×',
    eyebrow: 'Studio Notification',
    heading: 'A Booking Was Cancelled',
    subtitle: `Booking ${ctx.bookingNumber} has been released from your calendar.`,
    recipientName: ctx.recipientName,
    intro: `Booking ${ctx.bookingNumber} for ${ctx.serviceName} (${ctx.appointmentLocalTime}) has been cancelled.`,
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
      retryUrl: ctx.retryUrl ?? brand?.appUrl ?? 'https://nearkart.app',
      supportEmail: ctx.supportEmail ?? brand?.supportEmail ?? 'support@nearkart.app',
      amountAttemptedFormatted: ctx.totalFormatted,
      bookingNumber: ctx.bookingNumber,
      serviceName: ctx.serviceName,
      businessName: ctx.businessName,
      failureSummary: ctx.reason,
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
  return buildEditorialBookingNotice({
    eventType: 'BOOKING_EXPIRED',
    subject: `Booking hold expired (${ctx.bookingNumber})`,
    preheader: `Your unpaid hold for ${ctx.serviceName} expired before payment completed.`,
    tone: 'warm',
    symbol: '!',
    eyebrow: 'Hold Expired',
    heading: 'Your Booking Hold Expired',
    subtitle: 'No charge was made for this appointment.',
    recipientName: ctx.recipientName,
    intro: `Your unpaid hold for ${ctx.serviceName} at ${ctx.businessName} (${ctx.appointmentLocalTime}) expired before payment was completed. No charge was made.`,
    rows: [
      { label: 'Reference', value: ctx.bookingNumber },
      { label: 'Service', value: ctx.serviceName },
      { label: 'Studio', value: ctx.businessName },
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
  return buildEditorialBookingNotice({
    eventType: 'LATE_PAYMENT_REFUND',
    subject: `Automatic full refund initiated (${ctx.bookingNumber})`,
    preheader: `We initiated an automatic full refund of ${refundAmount}.`,
    tone: 'sage',
    symbol: '↺',
    eyebrow: 'Automatic Refund',
    heading: 'Automatic Full Refund Initiated',
    subtitle: 'Your late payment is being refunded automatically.',
    recipientName: ctx.recipientName,
    intro: `Your payment arrived after booking ${ctx.bookingNumber} at ${ctx.businessName} had already expired or been cancelled. We have automatically initiated a full refund of ${refundAmount}.`,
    rows: [
      { label: 'Reference', value: ctx.bookingNumber },
      { label: 'Studio', value: ctx.businessName },
      { label: 'Refund Amount', value: refundAmount, emphasize: true },
    ],
    panel: {
      tone: 'sage',
      title: 'Refund Timing',
      body: 'Refunds typically appear on your original payment method within 5–10 business days depending on your card issuer.',
    },
    brand,
  });
}
