import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  countBookingView,
  customerBookingViews,
  fetchBookingView,
  ownerBookingViews,
} from '@/lib/booking-views';
import { zonedLocalToUtcIso } from '@/lib/zoned-time';
import type { PaginatedData } from '@/types/api';
import type { BookingStatus, BookingView } from '@/types/booking';
import type { ListBookingsParams } from '@/types/dashboard';
import { makeBooking } from './fixtures';

const now = new Date('2027-06-15T12:00:00.000Z');
const day = (offset: number) => new Date(now.getTime() + offset * 86_400_000).toISOString();

/** In-memory stand-in that follows the filter, sort and 100-row limit of the backend endpoint. */
function fakeBackend(rows: BookingView[]) {
  const calls: ListBookingsParams[] = [];
  const list = async (params: ListBookingsParams): Promise<PaginatedData<BookingView>> => {
    calls.push(params);
    const { page = 1, limit = 20, sortOrder = 'desc' } = params;
    assert.ok(limit <= 100, 'the backend rejects limits above 100');
    const direction = sortOrder === 'asc' ? 1 : -1;
    const matches = rows
      .filter(
        (row) =>
          (!params.status || row.status === params.status) &&
          (!params.fromDate || row.startAt >= params.fromDate) &&
          (!params.toDate || row.startAt <= params.toDate),
      )
      .sort((a, b) => direction * a.startAt.localeCompare(b.startAt));
    return {
      items: matches.slice((page - 1) * limit, page * limit),
      page,
      limit,
      total: matches.length,
      totalPages: Math.ceil(matches.length / limit),
    };
  };
  return { list, calls };
}

const row = (id: string, status: BookingStatus, offset: number) =>
  makeBooking({ id, status, startAt: day(offset) });

describe('booking views (NK-14)', () => {
  const rows = [
    row('soon', 'CONFIRMED', 1),
    row('later', 'CONFIRMED', 5),
    row('started', 'CONFIRMED', -1),
    row('done', 'COMPLETED', -3),
    row('missed', 'NO_SHOW', -2),
    row('mine', 'CANCELLED_BY_CUSTOMER', 2),
    row('theirs', 'CANCELLED_BY_BUSINESS', 3),
    row('expired', 'EXPIRED', 4),
    row('unpaid', 'PENDING_PAYMENT', 6),
  ];
  const ids = async (view: Parameters<typeof fetchBookingView>[1], page = 1, limit = 12) => {
    const result = await fetchBookingView(fakeBackend(rows).list, view, { page, limit, now });
    return result.items.map((item) => item.id);
  };

  it('splits customer bookings into upcoming, pending, past and cancelled', async () => {
    assert.deepEqual(await ids(customerBookingViews.upcoming), ['soon', 'later']);
    assert.deepEqual(await ids(customerBookingViews.pending), ['unpaid']);
    assert.deepEqual(await ids(customerBookingViews.past), ['started', 'missed', 'done']);
    assert.deepEqual(await ids(customerBookingViews.cancelled), ['expired', 'theirs', 'mine']);
  });

  it('gives owners separate views for started, no-show and cancelled bookings', async () => {
    assert.deepEqual(await ids(ownerBookingViews.needsUpdate), ['started']);
    assert.deepEqual(await ids(ownerBookingViews.noShow), ['missed']);
    assert.deepEqual(await ids(ownerBookingViews.cancelled), ['theirs', 'mine']);
    assert.equal((await ids(ownerBookingViews.all)).length, rows.length);
  });

  it('pages a merged view without losing or repeating rows, even past 100 per status', async () => {
    const many = Array.from({ length: 260 }, (_, i) =>
      row(`b${i}`, i % 2 === 0 ? 'CANCELLED_BY_CUSTOMER' : 'EXPIRED', -i - 1),
    );
    const { list } = fakeBackend(many);
    const seen: string[] = [];
    for (let page = 1; page <= 6; page += 1) {
      const result = await fetchBookingView(list, customerBookingViews.cancelled, {
        page,
        limit: 50,
        now,
      });
      assert.equal(result.total, 260);
      assert.equal(result.totalPages, 6);
      seen.push(...result.items.map((item) => item.id));
    }
    assert.deepEqual(seen, many.map((item) => item.id));
  });

  it('counts from backend totals while requesting a single row', async () => {
    const { list, calls } = fakeBackend(rows);
    assert.equal(await countBookingView(list, customerBookingViews.cancelled, undefined, now), 3);
    assert.ok(calls.every((call) => call.limit === 1));
  });
});

describe('zonedLocalToUtcIso', () => {
  it('reads the value in the studio timezone across DST', () => {
    assert.equal(zonedLocalToUtcIso('2027-01-15T09:00', 'America/Chicago'), '2027-01-15T15:00:00.000Z');
    assert.equal(zonedLocalToUtcIso('2027-07-15T09:00', 'America/Chicago'), '2027-07-15T14:00:00.000Z');
    assert.equal(zonedLocalToUtcIso('2027-03-14T03:00', 'America/Chicago'), '2027-03-14T08:00:00.000Z');
  });

  it('rejects invalid values and the hour skipped in spring', () => {
    assert.equal(zonedLocalToUtcIso('2027-03-14T02:30', 'America/Chicago'), null);
    assert.equal(zonedLocalToUtcIso('2027-02-30T09:00', 'America/Chicago'), null);
    assert.equal(zonedLocalToUtcIso('', 'America/Chicago'), null);
  });
});
