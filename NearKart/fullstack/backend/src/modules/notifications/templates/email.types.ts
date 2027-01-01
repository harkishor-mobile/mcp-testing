/**
 * Strongly typed contracts separating dynamic email data from HTML presentation.
 * All image URLs must be absolute HTTPS URLs for production email clients.
 */

export type EmailTemplateId =
  | 'EMAIL_VERIFICATION_OTP'
  | 'PASSWORD_RECOVERY_OTP'
  | 'PASSWORD_RESET_SUCCESS'
  | 'WELCOME'
  | 'BOOKING_CONFIRMED_CUSTOMER'
  | 'PAYMENT_SUCCESS'
  | 'PAYMENT_FAILED'
  | 'REFUND_PROCESSED';

export interface EmailSocialLink {
  /** Accessible label (e.g. "Instagram", "Facebook", "X"). */
  label: string;
  /** Short badge monogram rendered if icon image is unavailable (e.g. "IG"). */
  monogram: string;
  /** Absolute HTTPS profile URL. Never invent unconfigured social URLs. */
  url: string;
}

export interface EmailBrandOptions {
  /** Optional absolute HTTPS URL for the NearKart logo mark in the header. */
  logoUrl?: string;
  /** Configured social channels; omit when not yet live (no fake URLs invented). */
  socialLinks?: EmailSocialLink[];
  /** Optional public support email shown in footers or fallback guidance. */
  supportEmail?: string;
  /** Optional absolute HTTPS URL for the main web app (used only when a template allows it). */
  appUrl?: string;
  /** Current copyright year (defaults to current UTC year at render time). */
  copyrightYear?: number;
}

export interface RenderedPremiumEmail {
  eventType: EmailTemplateId;
  subject: string;
  preheader: string;
  html: string;
  text: string;
}

export interface EmailVerificationOtpData {
  recipientName: string;
  /** Exact 6-digit numeric string preserving leading zeros (e.g. "004291"). */
  otp: string;
  /** Defaults to 15 minutes when omitted. */
  expiryMinutes?: number;
  heroImageUrl?: string;
}

export interface PasswordRecoveryOtpData {
  recipientName: string;
  /** Exact 6-digit numeric string preserving leading zeros (e.g. "004291"). */
  otp: string;
  /** Defaults to 15 minutes when omitted. */
  expiryMinutes?: number;
  heroImageUrl?: string;
}

export interface PasswordResetSuccessData {
  recipientName: string;
  loginUrl: string;
  completedAtLabel?: string;
  supportEmail?: string;
  heroImageUrl?: string;
}

export interface WelcomeEmailData {
  recipientName: string;
  exploreUrl: string;
  heroImageUrl?: string;
}

export interface BookingConfirmationData {
  recipientName: string;
  bookingNumber: string;
  serviceName: string;
  businessName: string;
  businessLocation: string;
  appointmentDateTime: string;
  durationLabel?: string;
  totalPaidFormatted?: string;
  currency?: string;
  paymentStatusLabel?: string;
  transactionReference?: string;
  paymentDate?: string;
  bookingDetailsUrl: string;
  serviceImageUrl?: string;
  serviceImageAlt?: string;
}

export interface RefundProcessedData {
  recipientName: string;
  bookingNumber: string;
  businessName: string;
  serviceName: string;
  appointmentDateTime: string;
  refundAmountFormatted: string;
  currency: string;
  refundStatusLabel: string;
  refundReference: string;
  bookingDetailsUrl: string;
  reasonLabel?: string;
}

export interface PaymentSuccessData {
  recipientName: string;
  amountPaidFormatted: string;
  transactionId: string;
  paymentDate: string;
  orderDetailsUrl: string;
  bookingNumber?: string;
  serviceName?: string;
  businessName?: string;
  paymentMethodLabel?: string;
  heroImageUrl?: string;
}

export interface PaymentFailedData {
  recipientName: string;
  /** Optional retry URL — "Try Again" CTA renders ONLY when a valid retry action is available. */
  retryUrl?: string;
  supportEmail: string;
  amountAttemptedFormatted?: string;
  bookingNumber?: string;
  serviceName?: string;
  businessName?: string;
  heroImageUrl?: string;
}
