'use client';

import * as React from 'react';
import { strings } from '@/config/strings';
import { ApiClientError } from '@/lib/api-client';
import { bookingsApi } from '@/lib/api/bookings';
import { isAllowedStripeCheckoutUrl, isCheckoutInProgressError } from '@/lib/booking-helpers';

/** Reopens the Stripe checkout page of a booking that is still on hold. */
export function useResumePayment() {
  const lock = React.useRef(false);
  const [resuming, setResuming] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const resume = async (bookingId: string): Promise<void> => {
    if (lock.current) return;
    lock.current = true;
    setResuming(true);
    setError(null);
    try {
      const { checkoutUrl } = await bookingsApi.resumeCheckoutSession(bookingId);
      if (!isAllowedStripeCheckoutUrl(checkoutUrl)) {
        setError(strings.booking.invalidCheckoutUrl);
        return;
      }
      window.location.assign(checkoutUrl);
    } catch (err) {
      if (isCheckoutInProgressError(err)) setError(strings.booking.checkoutInProgressError);
      else setError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    } finally {
      lock.current = false;
      setResuming(false);
    }
  };

  return { resume, resuming, error };
}
