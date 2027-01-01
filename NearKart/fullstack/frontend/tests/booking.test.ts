import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ApiClientError, api } from '@/lib/api-client';
import { executeWithCheckoutRetry } from '@/lib/api/bookings';
import nextConfig from '../next.config';
import {
  groupSlotsByDayPart,
  addDaysToYmd,
  computeCancellationCutoffIso,
  deriveCheckoutResultState,
  formatHoldRemaining,
  isAllowedStripeCheckoutUrl,
  isCheckoutInProgressError,
  isDateWithinBookingWindow,
  isValidUuid,
} from '@/lib/booking-helpers';
import type { BookingView } from '@/types/booking';

const baseBooking: BookingView = {
  id: '00000000-0000-4000-8000-000000000001',
  bookingNumber: 'NK-000042',
  businessId: '00000000-0000-4000-8000-000000000002',
  businessName: 'Sage & Cedar Skin Studio',
  businessSlug: 'sage-cedar',
  serviceId: '00000000-0000-4000-8000-000000000003',
  customerId: '00000000-0000-4000-8000-000000000004',
  serviceNameSnapshot: 'Signature Botanical Facial',
  serviceDurationMinutesSnapshot: 60,
  cancellationHoursSnapshot: 24,
  bufferMinutesSnapshot: 15,
  startAt: '2027-01-15T16:00:00.000Z',
  endAt: '2027-01-15T17:00:00.000Z',
  timezone: 'America/Chicago',
  subtotalCents: 12500,
  taxCents: 0,
  platformFeeCents: 0,
  totalCents: 12500,
  currency: 'USD',
  status: 'PENDING_PAYMENT',
  customerNotes: null,
  cancellationReason: null,
  cancelledAt: null,
  completedAt: null,
  noShowMarkedAt: null,
  autoCompleted: false,
  expiresAt: '2027-01-01T12:15:00.000Z',
  createdAt: '2027-01-01T12:00:00.000Z',
  updatedAt: '2027-01-01T12:00:00.000Z',
  payment: {
    id: '00000000-0000-4000-8000-000000000005',
    status: 'PENDING',
    amountCents: 12500,
    refundedAmountCents: 0,
    currency: 'USD',
    paidAt: null,
    refundedAt: null,
    failureReason: null,
    anomalyFlag: false,
  },
  refunds: [],
};

describe('booking-helpers (NK-13)', () => {
  it('validates booking UUIDs and calendar date windows safely across DST', () => {
    assert.equal(isValidUuid(baseBooking.id), true);
    assert.equal(isValidUuid('not-a-uuid'), false);
    assert.equal(isValidUuid(''), false);

    assert.equal(addDaysToYmd('2027-03-13', 2), '2027-03-15');
    assert.equal(isDateWithinBookingWindow('2027-01-10', '2027-01-01', 90), true);
    assert.equal(isDateWithinBookingWindow('2026-12-31', '2027-01-01', 90), false);
    assert.equal(isDateWithinBookingWindow('2027-05-01', '2027-01-01', 90), false);
  });

  it('strictly allows only HTTPS Stripe Checkout redirect URLs', () => {
    assert.equal(isAllowedStripeCheckoutUrl('https://checkout.stripe.com/c/pay/cs_test_123'), true);
    assert.equal(isAllowedStripeCheckoutUrl('https://pay.stripe.com/receipts/abc'), true);
    assert.equal(isAllowedStripeCheckoutUrl('http://checkout.stripe.com/c/pay/cs_test_123'), false);
    assert.equal(isAllowedStripeCheckoutUrl('https://evil.example.com/checkout.stripe.com'), false);
    assert.equal(isAllowedStripeCheckoutUrl('javascript:alert(1)'), false);
    assert.equal(isAllowedStripeCheckoutUrl(null), false);
  });

  it('never displays confirmed without backend CONFIRMED + SUCCEEDED payment state', () => {
    // PENDING_PAYMENT always verifying (or still_processing on timeout / cancel query)
    assert.equal(deriveCheckoutResultState(baseBooking), 'verifying');
    assert.equal(deriveCheckoutResultState(baseBooking, { pollingTimedOut: true }), 'still_processing');
    assert.equal(deriveCheckoutResultState(baseBooking, { cancelledByQuery: true }), 'still_processing');

    // Even if booking says CONFIRMED but payment is NOT SUCCEEDED yet -> never confirmed!
    assert.equal(
      deriveCheckoutResultState({
        ...baseBooking,
        status: 'CONFIRMED',
        payment: { ...baseBooking.payment!, status: 'PENDING' },
      }),
      'verifying',
    );

    // Only CONFIRMED + SUCCEEDED shows confirmed
    assert.equal(
      deriveCheckoutResultState({
        ...baseBooking,
        status: 'CONFIRMED',
        payment: { ...baseBooking.payment!, status: 'SUCCEEDED' },
      }),
      'confirmed',
    );

    // Late payment after expiry/cancellation triggers automatic full refund state (ADR-10)
    assert.equal(
      deriveCheckoutResultState({
        ...baseBooking,
        status: 'EXPIRED',
        payment: { ...baseBooking.payment!, status: 'REFUND_PENDING', anomalyFlag: true },
      }),
      'late_payment_refund',
    );

    assert.equal(
      deriveCheckoutResultState({
        ...baseBooking,
        status: 'CANCELLED_BY_CUSTOMER',
        refunds: [],
      }),
      'cancelled',
    );

    assert.equal(
      deriveCheckoutResultState({
        ...baseBooking,
        status: 'EXPIRED',
        payment: { ...baseBooking.payment!, status: 'EXPIRED' },
      }),
      'expired',
    );

    assert.equal(
      deriveCheckoutResultState({
        ...baseBooking,
        status: 'PENDING_PAYMENT',
        payment: { ...baseBooking.payment!, status: 'FAILED' },
      }),
      'payment_failed',
    );
  });

  it('retries exactly once on 409 CHECKOUT_IN_PROGRESS honoring Retry-After', async () => {
    let attempts = 0;
    const waited: number[] = [];
    const result = await executeWithCheckoutRetry(
      async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new ApiClientError(
            409,
            'Checkout session creation is already in progress. Please retry in 2 seconds.',
            [],
            false,
            2,
          );
        }
        return 'ok';
      },
      async (ms) => {
        waited.push(ms);
      },
    );

    assert.equal(result, 'ok');
    assert.equal(attempts, 2);
    assert.deepEqual(waited, [2000]);

    // Does NOT retry slot-taken 409 without Retry-After / progress wording
    let slotAttempts = 0;
    await assert.rejects(
      () =>
        executeWithCheckoutRetry(
          async () => {
            slotAttempts += 1;
            throw new ApiClientError(409, 'Selected time slot is no longer available.');
          },
          async () => {},
        ),
      ApiClientError,
    );
    assert.equal(slotAttempts, 1);
  });

  it('parses Retry-After response header into ApiClientError', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          success: false,
          status: 409,
          message: 'Checkout session creation is already in progress.',
          timestamp: '2027-01-01T00:00:00.000Z',
        }),
        {
          status: 409,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': '3',
          },
        },
      );

    try {
      await assert.rejects(
        () => api.post('/bookings', {}),
        (err: unknown) => {
          assert.ok(err instanceof ApiClientError);
          assert.equal(err.status, 409);
          assert.equal(err.retryAfterSeconds, 3);
          assert.equal(isCheckoutInProgressError(err), true);
          return true;
        },
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('computes snapshotted cancellation cutoff and hold countdown', () => {
    assert.equal(
      computeCancellationCutoffIso('2027-01-15T16:00:00.000Z', 24),
      '2027-01-14T16:00:00.000Z',
    );
    assert.equal(
      formatHoldRemaining('2027-01-01T12:05:30.000Z', Date.parse('2027-01-01T12:00:00.000Z')),
      '5:30',
    );
    assert.equal(
      formatHoldRemaining('2027-01-01T11:59:00.000Z', Date.parse('2027-01-01T12:00:00.000Z')),
      null,
    );
  });
});

describe('groupSlotsByDayPart', () => {
  it('groups open times by the studio clock, keeps order, and drops empty parts', () => {
    const slots = ['15:00', '16:30', '17:00', '23:30'].map((time) => ({
      startAtUtc: `2027-01-15T${time}:00.000Z`,
    }));
    // Austin is UTC-6 in January.
    assert.deepEqual(
      groupSlotsByDayPart(slots, 'America/Chicago').map((group) => [group.part, group.slots.length]),
      [
        ['morning', 3],
        ['evening', 1],
      ],
    );
    assert.deepEqual(groupSlotsByDayPart([], 'America/Chicago'), []);
  });
});

describe('older Stripe return addresses', () => {
  it('lead to the result page instead of a 404', async () => {
    const redirects = (await nextConfig.redirects?.()) ?? [];
    assert.deepEqual(
      redirects.map(({ source, destination }) => [source, destination]),
      [
        ['/booking/success', '/checkout/result'],
        ['/booking/cancel', '/checkout/result?cancelled=true'],
      ],
    );
  });
});
