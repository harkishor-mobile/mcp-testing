import { computeCancellationCutoffIso } from '@/lib/booking-helpers';
import type { BookingView } from '@/types/booking';

export const MAX_IMAGE_UPLOAD_BYTES = 4_194_304; // 4 MB exact match with backend & BFF limit
export const MAX_GALLERY_IMAGES = 15;
export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type ImageValidationError = 'invalid_type' | 'too_large';

/**
 * Validates upload files client-side before sending multipart/form-data:
 * JPEG/PNG/WebP only and strictly <= 4 MB (4,194,304 bytes).
 */
export function validateImageFile(
  file: Pick<File, 'type' | 'size'>,
): ImageValidationError | null {
  if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(file.type)) {
    return 'invalid_type';
  }
  if (!Number.isFinite(file.size) || file.size <= 0 || file.size > MAX_IMAGE_UPLOAD_BYTES) {
    return 'too_large';
  }
  return null;
}

export function canCustomerCancelBooking(
  booking: Pick<BookingView, 'status' | 'startAt'>,
  nowMs: number,
): boolean {
  if (booking.status !== 'CONFIRMED' && booking.status !== 'PENDING_PAYMENT') {
    return false;
  }
  return nowMs < new Date(booking.startAt).getTime();
}

export function isCustomerFullRefundEligible(
  booking: Pick<BookingView, 'startAt' | 'cancellationHoursSnapshot' | 'status'>,
  nowMs: number,
): boolean {
  if (booking.status === 'PENDING_PAYMENT') {
    return false;
  }
  const cutoffMs = new Date(
    computeCancellationCutoffIso(booking.startAt, booking.cancellationHoursSnapshot),
  ).getTime();
  return Number.isFinite(cutoffMs) && nowMs <= cutoffMs;
}

export function canCustomerReviewBooking(
  booking: Pick<BookingView, 'status'>,
): boolean {
  return booking.status === 'COMPLETED';
}

export function canOwnerMarkCompleted(
  booking: Pick<BookingView, 'status' | 'endAt'>,
  nowMs: number,
): boolean {
  return booking.status === 'CONFIRMED' && nowMs >= new Date(booking.endAt).getTime();
}

/** ADR-09: a no-show can be recorded from 15 minutes after the scheduled start. */
export function noShowAvailableAtIso(startAt: string): string {
  return new Date(Date.parse(startAt) + 15 * 60 * 1000).toISOString();
}

export function canOwnerMarkNoShow(
  booking: Pick<BookingView, 'status' | 'startAt'>,
  nowMs: number,
): boolean {
  return (
    booking.status === 'CONFIRMED' && nowMs >= Date.parse(noShowAvailableAtIso(booking.startAt))
  );
}

export function canOwnerCancelBooking(
  booking: Pick<BookingView, 'status'>,
): boolean {
  return booking.status === 'PENDING_PAYMENT' || booking.status === 'CONFIRMED';
}

export function dollarsToCents(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const cents = Math.round(Number(trimmed) * 100);
  if (!Number.isSafeInteger(cents) || cents < 50 || cents > 1_000_000) return null;
  return cents;
}

export function centsToDollarInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function swapArrayItems<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number,
): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return [...items];
  }
  const copy = [...items];
  const [moved] = copy.splice(fromIndex, 1);
  if (moved !== undefined) {
    copy.splice(toIndex, 0, moved);
  }
  return copy;
}

export function bookingStatusBadgeVariant(
  status: BookingView['status'],
): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  switch (status) {
    case 'CONFIRMED':
    case 'COMPLETED':
      return 'success';
    case 'PENDING_PAYMENT':
      return 'warning';
    case 'CANCELLED_BY_CUSTOMER':
    case 'CANCELLED_BY_BUSINESS':
    case 'NO_SHOW':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function paymentStatusBadgeVariant(
  status: string | null | undefined,
): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  switch (status) {
    case 'SUCCEEDED':
      return 'success';
    case 'PENDING':
    case 'REFUND_PENDING':
      return 'warning';
    case 'REFUNDED':
    case 'PARTIALLY_REFUNDED':
      return 'info';
    case 'FAILED':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function businessStatusBadgeVariant(
  status: string,
): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  switch (status) {
    case 'ACTIVE':
      return 'success';
    case 'PENDING_REVIEW':
      return 'info';
    case 'PAUSED':
      return 'warning';
    case 'SUSPENDED':
      return 'danger';
    default:
      return 'neutral';
  }
}
