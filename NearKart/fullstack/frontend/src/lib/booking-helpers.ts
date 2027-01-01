import { ApiClientError } from '@/lib/api-client';
import type { BookingView, CheckoutResultState } from '@/types/booking';

const CHICAGO_TZ = 'America/Chicago';
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidUuid(value: string | null | undefined): value is string {
  return typeof value === 'string' && UUID_RE.test(value.trim());
}

export function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `nk-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

/** Returns today's calendar date (YYYY-MM-DD) in the business timezone (America/Chicago). */
export function getLocalTodayYmd(
  timeZone: string = CHICAGO_TZ,
  now: Date = new Date(),
): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2027';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/** Calendar-safe day arithmetic on a YYYY-MM-DD string (immune to DST offset shifts). */
export function addDaysToYmd(ymd: string, days: number): string {
  const match = YMD_RE.exec(ymd);
  if (!match) return ymd;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  dt.setUTCDate(dt.getUTCDate() + days);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isDateWithinBookingWindow(
  ymd: string,
  minYmd: string,
  maxAdvanceDays: number,
): boolean {
  if (!YMD_RE.test(ymd)) return false;
  const maxYmd = addDaysToYmd(minYmd, Math.max(0, maxAdvanceDays));
  return ymd >= minYmd && ymd <= maxYmd;
}

export function formatYmdHeading(ymd: string): string {
  const match = YMD_RE.exec(ymd);
  if (!match) return ymd;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12));
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(dt);
}

export function formatYmdChip(ymd: string): { weekday: string; day: string; month: string } {
  const match = YMD_RE.exec(ymd);
  if (!match) return { weekday: '', day: ymd, month: '' };
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12));
  return {
    weekday: new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short' }).format(dt),
    day: String(Number(match[3])),
    month: new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short' }).format(dt),
  };
}

/**
 * Validates that a payment redirect URL strictly points to Stripe Checkout over HTTPS.
 * Prevents open-redirect attacks from malformed or tampered responses.
 */
export function isAllowedStripeCheckoutUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'checkout.stripe.com' || host.endsWith('.stripe.com');
  } catch {
    return false;
  }
}

export function isCheckoutInProgressError(error: unknown): boolean {
  if (!(error instanceof ApiClientError) || error.status !== 409) return false;
  return (
    error.retryAfterSeconds !== null ||
    /already in progress|still in progress/i.test(error.message)
  );
}

export function getRetryAfterMs(error: unknown): number {
  if (error instanceof ApiClientError && error.retryAfterSeconds !== null) {
    return Math.min(5000, Math.max(1000, Math.round(error.retryAfterSeconds * 1000)));
  }
  return 2000;
}

/**
 * Derives the truthful checkout outcome strictly from backend booking/payment/refund state.
 * Never trusts URL query params (`session_id`, `success`) as confirmation.
 */
export function deriveCheckoutResultState(
  booking: BookingView,
  options: { pollingTimedOut?: boolean; cancelledByQuery?: boolean } = {},
): CheckoutResultState {
  const paymentStatus = booking.payment?.status ?? null;
  const hasRefundRecord =
    booking.refunds.length > 0 ||
    paymentStatus === 'REFUND_PENDING' ||
    paymentStatus === 'REFUNDED' ||
    paymentStatus === 'PARTIALLY_REFUNDED' ||
    booking.payment?.anomalyFlag === true;

  if (
    (booking.status === 'CANCELLED_BY_CUSTOMER' ||
      booking.status === 'CANCELLED_BY_BUSINESS' ||
      booking.status === 'EXPIRED') &&
    hasRefundRecord
  ) {
    return 'late_payment_refund';
  }

  if (booking.status === 'CONFIRMED' && paymentStatus === 'SUCCEEDED') {
    return 'confirmed';
  }

  if (booking.status === 'COMPLETED' || booking.status === 'NO_SHOW') {
    return 'confirmed';
  }

  if (
    booking.status === 'CANCELLED_BY_CUSTOMER' ||
    booking.status === 'CANCELLED_BY_BUSINESS'
  ) {
    return 'cancelled';
  }

  if (booking.status === 'EXPIRED') {
    return 'expired';
  }

  if (paymentStatus === 'FAILED') {
    return 'payment_failed';
  }

  if (options.pollingTimedOut || options.cancelledByQuery) {
    return 'still_processing';
  }

  return 'verifying';
}

export function computeCancellationCutoffIso(
  startAtIso: string,
  cancellationHours: number,
): string {
  const start = new Date(startAtIso);
  if (Number.isNaN(start.getTime())) return startAtIso;
  return new Date(start.getTime() - cancellationHours * 60 * 60 * 1000).toISOString();
}

export function formatHoldRemaining(expiresAtIso: string | null, nowMs: number = Date.now()): string | null {
  if (!expiresAtIso) return null;
  const diffSec = Math.floor((new Date(expiresAtIso).getTime() - nowMs) / 1000);
  if (!Number.isFinite(diffSec) || diffSec <= 0) return null;
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export type DayPart = 'morning' | 'afternoon' | 'evening';

/** Groups open times by part of the day in the studio's timezone, keeping their order. */
export function groupSlotsByDayPart<T extends { startAtUtc: string }>(
  slots: readonly T[],
  timeZone: string = CHICAGO_TZ,
): Array<{ part: DayPart; slots: T[] }> {
  const hourFormat = new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', hourCycle: 'h23' });
  const groups: Record<DayPart, T[]> = { morning: [], afternoon: [], evening: [] };
  for (const slot of slots) {
    const hour = Number(hourFormat.format(new Date(slot.startAtUtc)));
    groups[hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'].push(slot);
  }
  return (['morning', 'afternoon', 'evening'] as const)
    .filter((part) => groups[part].length > 0)
    .map((part) => ({ part, slots: groups[part] }));
}
