import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_IMAGE_UPLOAD_BYTES,
  canCustomerCancelBooking,
  canCustomerReviewBooking,
  canOwnerCancelBooking,
  canOwnerMarkCompleted,
  canOwnerMarkNoShow,
  centsToDollarInput,
  dollarsToCents,
  isCustomerFullRefundEligible,
  swapArrayItems,
  validateImageFile,
} from '@/lib/dashboard-helpers';

describe('dashboard-helpers (NK-14)', () => {
  it('enforces JPEG/PNG/WebP and <= 4 MB upload limit client-side', () => {
    assert.equal(validateImageFile({ type: 'image/jpeg', size: 1024 }), null);
    assert.equal(validateImageFile({ type: 'image/png', size: MAX_IMAGE_UPLOAD_BYTES }), null);
    assert.equal(validateImageFile({ type: 'image/webp', size: 50_000 }), null);
    assert.equal(validateImageFile({ type: 'image/gif', size: 1024 }), 'invalid_type');
    assert.equal(validateImageFile({ type: 'image/svg+xml', size: 1024 }), 'invalid_type');
    assert.equal(
      validateImageFile({ type: 'image/jpeg', size: MAX_IMAGE_UPLOAD_BYTES + 1 }),
      'too_large',
    );
    assert.equal(validateImageFile({ type: 'image/png', size: 0 }), 'too_large');
  });

  it('enforces snapshotted customer cancellation and refund eligibility (ADR-08)', () => {
    const startAt = '2027-01-15T16:00:00.000Z';
    const booking = {
      status: 'CONFIRMED' as const,
      startAt,
      cancellationHoursSnapshot: 24,
    };

    const beforeCutoff = Date.parse('2027-01-14T15:59:59.000Z');
    const insideCutoff = Date.parse('2027-01-15T10:00:00.000Z');
    const atStart = Date.parse(startAt);

    assert.equal(canCustomerCancelBooking(booking, beforeCutoff), true);
    assert.equal(isCustomerFullRefundEligible(booking, beforeCutoff), true);

    assert.equal(canCustomerCancelBooking(booking, insideCutoff), true);
    assert.equal(isCustomerFullRefundEligible(booking, insideCutoff), false);

    assert.equal(canCustomerCancelBooking(booking, atStart), false);
    assert.equal(
      canCustomerCancelBooking({ ...booking, status: 'COMPLETED' }, beforeCutoff),
      false,
    );
    assert.equal(
      isCustomerFullRefundEligible({ ...booking, status: 'PENDING_PAYMENT' }, beforeCutoff),
      false,
    );
  });

  it('enforces owner completion (>= endAt) and no-show (>= startAt + 15m) gates (ADR-09)', () => {
    const booking = {
      status: 'CONFIRMED' as const,
      startAt: '2027-01-15T16:00:00.000Z',
      endAt: '2027-01-15T17:00:00.000Z',
    };

    assert.equal(canOwnerMarkNoShow(booking, Date.parse('2027-01-15T16:14:59.000Z')), false);
    assert.equal(canOwnerMarkNoShow(booking, Date.parse('2027-01-15T16:15:00.000Z')), true);

    assert.equal(canOwnerMarkCompleted(booking, Date.parse('2027-01-15T16:59:59.000Z')), false);
    assert.equal(canOwnerMarkCompleted(booking, Date.parse('2027-01-15T17:00:00.000Z')), true);

    assert.equal(canOwnerCancelBooking(booking), true);
    assert.equal(canOwnerCancelBooking({ status: 'COMPLETED' }), false);
    assert.equal(canCustomerReviewBooking({ status: 'COMPLETED' }), true);
    assert.equal(canCustomerReviewBooking({ status: 'CONFIRMED' }), false);
  });

  it('converts USD dollar input to safe integer cents >= 50c', () => {
    assert.equal(dollarsToCents('65'), 6500);
    assert.equal(dollarsToCents('125.50'), 12550);
    assert.equal(dollarsToCents('0.49'), null);
    assert.equal(dollarsToCents('-10'), null);
    assert.equal(dollarsToCents('abc'), null);
    assert.equal(dollarsToCents('12.345'), null);
    assert.equal(centsToDollarInput(8500), '85.00');
  });

  it('reorders items immutably for gallery and service lists', () => {
    const src = ['a', 'b', 'c'];
    assert.deepEqual(swapArrayItems(src, 0, 1), ['b', 'a', 'c']);
    assert.deepEqual(swapArrayItems(src, 2, 0), ['c', 'a', 'b']);
    assert.deepEqual(swapArrayItems(src, 0, -1), ['a', 'b', 'c']);
    assert.deepEqual(src, ['a', 'b', 'c']);
  });
});
