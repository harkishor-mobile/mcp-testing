import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { ApiClientError } from '@/lib/api-client';
import { customerBookingsApi, ownerApi } from '@/lib/api/dashboard';
import { tokenManager } from '@/lib/token-manager';
import { makeBooking } from './fixtures';

const originalFetch = globalThis.fetch;
let requests: Array<{ method: string; path: string; body: unknown; auth: string | null }> = [];

function respond(status: number, data: unknown, message = 'ok') {
  globalThis.fetch = async (input, init) => {
    requests.push({
      method: init?.method ?? 'GET',
      path: String(input).split('/api/v1')[1] ?? '',
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
      auth: new Headers(init?.headers).get('authorization'),
    });
    return new Response(
      JSON.stringify({ success: status < 400, status, message, data, timestamp: '' }),
      { status, headers: { 'Content-Type': 'application/json' } },
    );
  };
}

describe('dashboard API (ADR-17, ADR-18)', () => {
  beforeEach(() => {
    requests = [];
    tokenManager.setTokens({
      accessToken: 'access',
      refreshToken: 'refresh',
      tokenType: 'Bearer',
      expiresIn: 900,
    });
  });
  afterEach(() => {
    globalThis.fetch = originalFetch;
    tokenManager.clearTokens();
  });

  it('unwraps a page of bookings and omits empty filters', async () => {
    const page = { items: [makeBooking()], page: 1, limit: 12, total: 1, totalPages: 1 };
    respond(200, page);
    const result = await customerBookingsApi.listMyBookings({ status: 'CONFIRMED', search: '', page: 1 });
    assert.deepEqual(result, page);
    assert.equal(requests[0]?.path, '/bookings/me?status=CONFIRMED&page=1');
    assert.equal(requests[0]?.auth, 'Bearer access');
  });

  it('sends each status change to its own backend endpoint without a client-side status', async () => {
    respond(200, { booking: makeBooking(), paymentStatus: 'REFUND_PENDING', message: 'ok' });
    await customerBookingsApi.cancelBooking('b1', ' Sick ');
    await ownerApi.cancelOwnerBooking('b1');
    await ownerApi.markCompleted('b1');
    await ownerApi.markNoShow('b1');
    assert.deepEqual(
      requests.map(({ method, path, body }) => [method, path, body]),
      [
        ['POST', '/bookings/b1/cancel', { reason: 'Sick' }],
        ['POST', '/owner/bookings/b1/cancel', {}],
        ['POST', '/owner/bookings/b1/complete', undefined],
        ['POST', '/owner/bookings/b1/no-show', undefined],
      ],
    );
  });

  it('surfaces backend refusals with their status and message', async () => {
    for (const [status, message] of [
      [400, 'Customers cannot cancel a booking at or after its scheduled start time.'],
      [403, 'You can only cancel your own bookings.'],
      [409, 'Booking cannot be cancelled in its current state.'],
    ] as const) {
      respond(status, undefined, message);
      await assert.rejects(
        customerBookingsApi.cancelBooking('b1'),
        (error: unknown) =>
          error instanceof ApiClientError && error.status === status && error.message === message,
      );
    }
  });
});
