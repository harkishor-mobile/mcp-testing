import { api, withIdempotencyKey } from '@/lib/api-client';
import { getRetryAfterMs, isCheckoutInProgressError } from '@/lib/booking-helpers';
import type {
  AvailabilityResponse,
  BookingView,
  CreateBookingPayload,
  CreateBookingResponse,
  ResumeCheckoutResponse,
} from '@/types/booking';

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Executes a booking/checkout call and retries ONCE when the backend responds
 * with `409 CHECKOUT_IN_PROGRESS` (`Retry-After` honored, clamped 1–5s).
 */
export async function executeWithCheckoutRetry<T>(
  operation: () => Promise<T>,
  sleep: (ms: number) => Promise<void> = defaultSleep,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (!isCheckoutInProgressError(error)) {
      throw error;
    }
    await sleep(getRetryAfterMs(error));
    return operation();
  }
}

export const bookingsApi = {
  getAvailability(
    slug: string,
    serviceId: string,
    date: string,
    signal?: AbortSignal,
  ): Promise<AvailabilityResponse> {
    const qs = new URLSearchParams({ serviceId, date });
    return api.get<AvailabilityResponse>(
      `/businesses/${encodeURIComponent(slug)}/availability?${qs.toString()}`,
      { skipAuth: true, signal },
    );
  },

  createBooking(
    payload: CreateBookingPayload,
    idempotencyKey: string,
  ): Promise<CreateBookingResponse> {
    return executeWithCheckoutRetry(() =>
      api.post<CreateBookingResponse>('/bookings', payload, {
        headers: withIdempotencyKey(idempotencyKey),
      }),
    );
  },

  getBookingById(bookingId: string, signal?: AbortSignal): Promise<BookingView> {
    return api.get<BookingView>(`/bookings/${encodeURIComponent(bookingId)}`, { signal });
  },

  resumeCheckoutSession(bookingId: string): Promise<ResumeCheckoutResponse> {
    return executeWithCheckoutRetry(() =>
      api.post<ResumeCheckoutResponse>(
        `/bookings/${encodeURIComponent(bookingId)}/checkout-session`,
      ),
    );
  },
};
