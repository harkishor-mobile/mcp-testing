import { escapeHtml } from '../../common/utils/html-escape.util';

export interface RenderedEmailTemplate {
  eventType: string;
  subject: string;
  html: string;
}

export interface BookingEmailContext {
  recipientName: string;
  businessName: string;
  serviceName: string;
  bookingNumber: string;
  appointmentLocalTime: string;
  totalFormatted: string;
  refundFormatted?: string;
  reason?: string;
}

function wrapLayout(title: string, bodyHtml: string): string {
  return `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1C1917;background:#FFFFFF;border:1px solid #E6E0D8;border-radius:8px;">
  <h2 style="margin:0 0 16px;color:#1F4E46;font-size:20px;">${escapeHtml(title)}</h2>
  ${bodyHtml}
  <hr style="border:none;border-top:1px solid #E6E0D8;margin:24px 0;" />
  <p style="margin:0;font-size:12px;color:#78716C;">NearKart · Greater Austin, TX · America/Chicago</p>
</div>`;
}

export function buildWelcomeEmail(firstName: string, appUrl: string): RenderedEmailTemplate {
  const safeName = escapeHtml(firstName);
  const safeUrl = escapeHtml(appUrl);
  return {
    eventType: 'WELCOME',
    subject: 'Welcome to NearKart!',
    html: wrapLayout(
      'Welcome to NearKart',
      `<p>Hi ${safeName},</p><p>Thanks for joining NearKart — discover, compare, and book trusted beauty and wellness services across Greater Austin.</p><p><a href="${safeUrl}" style="color:#1F4E46;font-weight:600;">Explore NearKart</a></p>`,
    ),
  };
}

export function buildEmailVerificationOtpEmail(
  firstName: string,
  otp: string,
): RenderedEmailTemplate {
  const safeName = escapeHtml(firstName);
  const safeOtp = escapeHtml(otp);
  return {
    eventType: 'EMAIL_VERIFICATION_OTP',
    subject: 'Verify your NearKart email address',
    html: wrapLayout(
      'Verify your email',
      `<p>Hi ${safeName},</p><p>Your NearKart email verification code is:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px;color:#1F4E46;">${safeOtp}</p><p>This code expires in 15 minutes and can only be used once.</p>`,
    ),
  };
}

export function buildPasswordResetEmail(
  firstName: string,
  resetUrl: string,
): RenderedEmailTemplate {
  const safeName = escapeHtml(firstName);
  const safeUrl = escapeHtml(resetUrl);
  return {
    eventType: 'PASSWORD_RESET_LINK',
    subject: 'Reset your NearKart password',
    html: wrapLayout(
      'Reset your password',
      `<p>Hi ${safeName},</p><p>Click the link below to reset your NearKart password (expires in 1 hour, single-use):</p><p><a href="${safeUrl}" style="color:#1F4E46;font-weight:600;">Reset Password</a></p><p>If you did not request this, you can safely ignore this email.</p>`,
    ),
  };
}

export function buildBookingConfirmedCustomerEmail(
  ctx: BookingEmailContext,
): RenderedEmailTemplate {
  return {
    eventType: 'BOOKING_CONFIRMED_CUSTOMER',
    subject: `Booking confirmed (${ctx.bookingNumber}) — ${ctx.businessName}`,
    html: wrapLayout(
      'Your booking is confirmed',
      `<p>Hi ${escapeHtml(ctx.recipientName)},</p><p>Your appointment at <strong>${escapeHtml(ctx.businessName)}</strong> is confirmed.</p><p><strong>Reference:</strong> ${escapeHtml(ctx.bookingNumber)}<br/><strong>Service:</strong> ${escapeHtml(ctx.serviceName)}<br/><strong>When:</strong> ${escapeHtml(ctx.appointmentLocalTime)}<br/><strong>Total Paid:</strong> ${escapeHtml(ctx.totalFormatted)}</p>`,
    ),
  };
}

export function buildBookingConfirmedOwnerEmail(
  ctx: BookingEmailContext,
): RenderedEmailTemplate {
  return {
    eventType: 'BOOKING_CONFIRMED_OWNER',
    subject: `New booking (${ctx.bookingNumber}) — ${ctx.serviceName}`,
    html: wrapLayout(
      'You have a new confirmed booking',
      `<p>Hi ${escapeHtml(ctx.recipientName)},</p><p>A new booking has been confirmed for <strong>${escapeHtml(ctx.businessName)}</strong>.</p><p><strong>Reference:</strong> ${escapeHtml(ctx.bookingNumber)}<br/><strong>Service:</strong> ${escapeHtml(ctx.serviceName)}<br/><strong>When:</strong> ${escapeHtml(ctx.appointmentLocalTime)}<br/><strong>Amount:</strong> ${escapeHtml(ctx.totalFormatted)}</p>`,
    ),
  };
}

export function buildBookingCancelledCustomerEmail(
  ctx: BookingEmailContext,
): RenderedEmailTemplate {
  const refundLine = ctx.refundFormatted
    ? `<br/><strong>Refund:</strong> ${escapeHtml(ctx.refundFormatted)}`
    : '';
  const reasonLine = ctx.reason ? `<br/><strong>Reason:</strong> ${escapeHtml(ctx.reason)}` : '';
  return {
    eventType: 'BOOKING_CANCELLED_CUSTOMER',
    subject: `Booking cancelled (${ctx.bookingNumber})`,
    html: wrapLayout(
      'Your booking has been cancelled',
      `<p>Hi ${escapeHtml(ctx.recipientName)},</p><p>Your appointment at <strong>${escapeHtml(ctx.businessName)}</strong> has been cancelled.</p><p><strong>Reference:</strong> ${escapeHtml(ctx.bookingNumber)}<br/><strong>Service:</strong> ${escapeHtml(ctx.serviceName)}<br/><strong>Original Time:</strong> ${escapeHtml(ctx.appointmentLocalTime)}${refundLine}${reasonLine}</p>`,
    ),
  };
}

export function buildBookingCancelledOwnerEmail(
  ctx: BookingEmailContext,
): RenderedEmailTemplate {
  const reasonLine = ctx.reason ? `<br/><strong>Reason:</strong> ${escapeHtml(ctx.reason)}` : '';
  return {
    eventType: 'BOOKING_CANCELLED_OWNER',
    subject: `Booking cancelled (${ctx.bookingNumber}) — ${ctx.serviceName}`,
    html: wrapLayout(
      'A booking was cancelled',
      `<p>Hi ${escapeHtml(ctx.recipientName)},</p><p>Booking <strong>${escapeHtml(ctx.bookingNumber)}</strong> for <strong>${escapeHtml(ctx.serviceName)}</strong> (${escapeHtml(ctx.appointmentLocalTime)}) has been cancelled.${reasonLine}</p>`,
    ),
  };
}

export function buildPaymentFailedEmail(
  ctx: BookingEmailContext,
): RenderedEmailTemplate {
  const reasonLine = ctx.reason ? `<p>Reason: ${escapeHtml(ctx.reason)}</p>` : '';
  return {
    eventType: 'PAYMENT_FAILED',
    subject: `Payment failed for booking ${ctx.bookingNumber}`,
    html: wrapLayout(
      'Payment attempt failed',
      `<p>Hi ${escapeHtml(ctx.recipientName)},</p><p>We could not complete payment for <strong>${escapeHtml(ctx.serviceName)}</strong> at <strong>${escapeHtml(ctx.businessName)}</strong> (${escapeHtml(ctx.appointmentLocalTime)}).</p>${reasonLine}<p>Please retry checkout before your hold expires.</p>`,
    ),
  };
}

export function buildBookingExpiredEmail(
  ctx: BookingEmailContext,
): RenderedEmailTemplate {
  return {
    eventType: 'BOOKING_EXPIRED',
    subject: `Booking hold expired (${ctx.bookingNumber})`,
    html: wrapLayout(
      'Your booking hold expired',
      `<p>Hi ${escapeHtml(ctx.recipientName)},</p><p>Your unpaid hold for <strong>${escapeHtml(ctx.serviceName)}</strong> at <strong>${escapeHtml(ctx.businessName)}</strong> (${escapeHtml(ctx.appointmentLocalTime)}) expired before payment was completed. No charge was made.</p>`,
    ),
  };
}

export function buildLatePaymentRefundEmail(
  ctx: BookingEmailContext,
): RenderedEmailTemplate {
  return {
    eventType: 'LATE_PAYMENT_REFUND',
    subject: `Automatic full refund initiated (${ctx.bookingNumber})`,
    html: wrapLayout(
      'Automatic full refund initiated',
      `<p>Hi ${escapeHtml(ctx.recipientName)},</p><p>Your payment arrived after booking <strong>${escapeHtml(ctx.bookingNumber)}</strong> at <strong>${escapeHtml(ctx.businessName)}</strong> had already expired or been cancelled. We have automatically initiated a full refund of <strong>${escapeHtml(ctx.refundFormatted ?? ctx.totalFormatted)}</strong>.</p>`,
    ),
  };
}
