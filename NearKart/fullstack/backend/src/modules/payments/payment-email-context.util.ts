import { RefundReason } from '@prisma/client';

export function buildBookingDetailsUrl(frontendUrl: string, bookingId: string): string {
  const base = frontendUrl.replace(/\/+$/, '');
  return `${base}/dashboard/bookings/${encodeURIComponent(bookingId)}`;
}

export function formatBusinessLocation(business: {
  addressLine1?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
}): string {
  const parts = [business.addressLine1, business.city, business.state]
    .map((p) => (typeof p === 'string' ? p.trim() : ''))
    .filter((p) => p.length > 0);
  if (parts.length === 0) {
    return 'Greater Austin, TX';
  }
  const line = parts.join(', ');
  const zip = typeof business.postalCode === 'string' ? business.postalCode.trim() : '';
  return zip ? `${line} ${zip}` : line;
}

export function formatDurationLabel(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return '';
  }
  return minutes === 1 ? '1 minute' : `${minutes} minutes`;
}

export function mapRefundReasonLabel(reason: RefundReason): string {
  switch (reason) {
    case RefundReason.CUSTOMER_CANCEL:
      return 'Customer cancellation';
    case RefundReason.BUSINESS_CANCEL:
      return 'Studio cancellation';
    case RefundReason.LATE_PAYMENT_CONFLICT:
      return 'Booking expired or cancelled before payment completed';
    default:
      return 'Booking refund';
  }
}

export function buildPaymentSucceededSourceEventId(paymentId: string): string {
  return `payment:${paymentId}:succeeded`.slice(0, 120);
}

export function buildPaymentFailedSourceEventId(
  paymentId: string,
  attemptRef: string,
): string {
  return `payment:${paymentId}:failed:${attemptRef}`.slice(0, 120);
}

export function buildLateRefundInitiatedSourceEventId(refundId: string): string {
  return `refund:${refundId}:initiated`.slice(0, 120);
}

export function buildRefundProcessedSourceEventId(refundId: string): string {
  return `refund:${refundId}:succeeded`.slice(0, 120);
}

/**
 * Strips free-text details from Stripe refund failure reasons so only safe enum-like
 * codes are written to structured operational alert logs.
 */
export function sanitizeRefundFailureCode(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') {
    return 'unknown';
  }
  const normalized = raw.trim().toLowerCase();
  if (/^[a-z0-9_]{1,64}$/.test(normalized)) {
    return normalized;
  }
  return 'provider_refund_failed';
}
