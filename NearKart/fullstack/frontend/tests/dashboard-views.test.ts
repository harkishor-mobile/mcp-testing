import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { QueryClient, QueryClientProvider, type QueryKey } from '@tanstack/react-query';
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { SearchParamsContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime';
import { createElement, type ComponentProps, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CustomerBookingDetail } from '@/components/dashboard/customer-booking-detail';
import { CustomerBookingsList } from '@/components/dashboard/customer-bookings-list';
import { CustomerOverview } from '@/components/dashboard/customer-overview';
import { CustomerShell } from '@/components/dashboard/customer-shell';
import { changedAddress } from '@/components/owner/address-fields';
import { OwnerBookingsQueue } from '@/components/owner/owner-bookings-queue';
import { OwnerBusinessManager } from '@/components/owner/owner-business-manager';
import { OwnerOverview } from '@/components/owner/owner-overview';
import { OwnerServicesManager } from '@/components/owner/owner-services-manager';
import { OwnerShell } from '@/components/owner/owner-shell';
import { strings } from '@/config/strings';
import { AuthContext, type AuthContextValue } from '@/contexts/auth-context';
import { ApiClientError } from '@/lib/api-client';
import type { AuthUser } from '@/types/auth';
import type { BookingView } from '@/types/booking';
import { makeBooking, makeBusiness, makeUser } from './fixtures';

const never = async () => {
  throw new Error('not used while rendering');
};

type Seed = { key: QueryKey; data: unknown } | { key: QueryKey; error: Error };

/** Renders a real dashboard component to HTML with the given session and query results. */
function render(node: ReactNode, user: AuthUser | null, seeds: Seed[] = []): string {
  const client = new QueryClient({
    defaultOptions: { queries: { retryOnMount: false, staleTime: Infinity } },
  });
  for (const seed of seeds) {
    if ('data' in seed) {
      client.setQueryData(seed.key, seed.data);
    } else {
      client
        .getQueryCache()
        .build(client, { queryKey: seed.key })
        .setState({ status: 'error', error: seed.error, fetchStatus: 'idle' });
    }
  }
  const auth: AuthContextValue = {
    user,
    status: user ? 'authenticated' : 'guest',
    isAuthenticated: user !== null,
    login: never,
    register: never,
    logout: never,
    logoutAll: never,
    shouldRedirectGuest: () => true,
    refreshUser: never,
    resendVerification: never,
  };
  const router = { push() {}, replace() {}, refresh() {}, back() {}, forward() {}, prefetch() {} };
  return renderToStaticMarkup(
    createElement(
      AppRouterContext.Provider,
      { value: router as unknown as ComponentProps<typeof AppRouterContext.Provider>['value'] },
      createElement(
        SearchParamsContext.Provider,
        { value: new URLSearchParams() },
        createElement(
          QueryClientProvider,
          { client },
          createElement(AuthContext.Provider, { value: auth }, node),
        ),
      ),
    ),
  );
}

const page = (items: BookingView[]) => ({
  items,
  page: 1,
  limit: 12,
  total: items.length,
  totalPages: items.length ? 1 : 0,
});
const offline = new ApiClientError(0, strings.errors.network, [], true);
const notFound = new ApiClientError(404, 'Business profile not found.');
const customer = makeUser();
const owner = makeUser({ id: 'owner-1', role: 'BUSINESS_OWNER', hasBusiness: true });

describe('customer dashboard', () => {
  const upcomingKey = ['customer-bookings', 'list', 'upcoming', 1, ''];
  const list = (seeds?: Seed[]) => render(createElement(CustomerBookingsList), customer, seeds);
  const detail = (seeds?: Seed[], user = customer) =>
    render(createElement(CustomerBookingDetail, { bookingId: 'booking-1' }), user, seeds);

  it('greets the customer with counts taken from backend totals', () => {
    const html = render(createElement(CustomerOverview), customer, [
      {
        key: ['customer-bookings', 'overview'],
        data: {
          upcomingCount: 73,
          nextAppointment: makeBooking(),
          pendingCount: 2,
          pending: [],
          completedCount: 151,
          recent: [makeBooking()],
        },
      },
    ]);
    for (const text of [
      'Welcome back, Ava',
      '>73<',
      '>151<',
      'Signature Facial',
      // Each number opens the list it counts.
      '/dashboard/bookings?tab=upcoming',
      '/dashboard/bookings?tab=pending',
      '/dashboard/bookings?tab=past',
    ]) {
      assert.ok(html.includes(text), text);
    }
  });

  it('shows studio, service, studio-local time, reference, price and both statuses', () => {
    const html = list([{ key: upcomingKey, data: page([makeBooking()]) }]);
    for (const text of [
      'Glow Studio',
      'Signature Facial',
      'Jun 20, 2027, 10:00',
      'NK-2027-000001',
      '$95.00',
      strings.status.booking.CONFIRMED,
      strings.status.payment.SUCCEEDED,
      '/dashboard/bookings/booking-1',
    ]) {
      assert.ok(html.includes(text), text);
    }
  });

  it('covers loading, empty and retryable error states', () => {
    assert.ok(list().includes('aria-busy="true"'));
    assert.ok(list([{ key: upcomingKey, data: page([]) }]).includes(strings.dashboard.emptyTabs.upcoming.title));
    const failed = list([{ key: upcomingKey, error: offline }]);
    assert.ok(failed.includes(strings.dashboard.loadErrorTitle));
    assert.ok(failed.includes(strings.errorPages.tryAgain));
  });

  it('shows payment, refund and policy details as the backend reports them', () => {
    const booking = makeBooking({
      status: 'CANCELLED_BY_CUSTOMER',
      refunds: [
        {
          id: 'refund-1',
          amountCents: 9500,
          currency: 'USD',
          reason: 'CUSTOMER_CANCEL',
          status: 'PENDING',
          succeededAt: null,
          createdAt: '2027-06-02T00:00:00.000Z',
        },
      ],
    });
    if (booking.payment) booking.payment.status = 'REFUND_PENDING';
    const html = detail([{ key: ['booking-detail', 'booking-1'], data: booking }]);
    for (const text of [
      strings.status.booking.CANCELLED_BY_CUSTOMER,
      strings.status.payment.REFUND_PENDING,
      strings.dashboard.refundsHeading,
      strings.dashboard.policyHeading,
    ]) {
      assert.ok(html.includes(text), text);
    }
  });

  it('separates an unavailable booking from a temporary failure', () => {
    const key = ['booking-detail', 'booking-1'];
    for (const status of [403, 404]) {
      const html = detail([{ key, error: new ApiClientError(status, 'denied') }]);
      assert.ok(html.includes(strings.checkoutResult.notFoundTitle));
      assert.ok(!html.includes(strings.errorPages.tryAgain));
    }
    const failed = detail([{ key, error: offline }]);
    assert.ok(failed.includes(strings.errorPages.tryAgain));
    assert.ok(!failed.includes(strings.checkoutResult.notFoundTitle));
  });

  it("does not show another customer's booking to the studio owner in the customer area", () => {
    const html = detail(
      [
        {
          key: ['booking-detail', 'booking-1'],
          data: makeBooking({ customerNotes: 'Allergic to lavender' }),
        },
      ],
      owner,
    );
    assert.ok(html.includes(strings.dashboard.ownerViewTitle));
    assert.ok(!html.includes('Allergic to lavender'));
  });
});

describe('owner dashboard', () => {
  const business = { key: ['owner-business'], data: makeBusiness() };
  const refunded = makeBooking({ id: 'booking-2', serviceNameSnapshot: 'Hot Stone Massage' });
  if (refunded.payment) {
    refunded.payment = {
      ...refunded.payment,
      id: 'payment-2',
      status: 'REFUNDED',
      refundedAmountCents: 9500,
    };
  }

  it('shows totals, upcoming appointments and payment records without a computed revenue', () => {
    const html = render(createElement(OwnerOverview), owner, [
      business,
      {
        key: ['owner-bookings', 'overview'],
        data: {
          upcoming: { ...page([makeBooking()]), total: 64 },
          needsUpdateCount: 3,
          completedCount: 212,
          recent: [makeBooking(), refunded],
        },
      },
    ]);
    for (const text of [
      'Glow Studio',
      '>64<',
      '>212<',
      strings.status.payment.SUCCEEDED,
      strings.status.payment.REFUNDED,
      'Refunded $95.00',
    ]) {
      assert.ok(html.includes(text), text);
    }
    assert.ok(!html.includes('$190.00'), 'amounts must not be added up in the browser');
    assert.ok(!/revenue/i.test(html));
  });

  it('offers setup only when the studio is missing, and retry for other failures', () => {
    const views = [
      { node: createElement(OwnerOverview), key: ['owner-business'], expected: strings.owner.startOnboarding },
      { node: createElement(OwnerBusinessManager), key: ['owner-business'], expected: strings.owner.onboardingTitle },
      { node: createElement(OwnerServicesManager), key: ['owner-services', ''], expected: strings.owner.startOnboarding },
      { node: createElement(OwnerBookingsQueue), key: ['owner-bookings', 'list', 'upcoming', 1, ''], expected: strings.owner.startOnboarding },
    ];
    for (const { node, key, expected } of views) {
      const missing = render(node, owner, [{ key, error: notFound }]);
      assert.ok(missing.includes(expected), key.join('/'));
      const failed = render(node, owner, [{ key, error: offline }]);
      assert.ok(failed.includes(strings.errorPages.tryAgain), key.join('/'));
      assert.ok(!failed.includes(expected), key.join('/'));
    }
  });

  it('lists bookings, and covers loading and empty states', () => {
    const key = ['owner-bookings', 'list', 'upcoming', 1, ''];
    const queue = (seeds?: Seed[]) => render(createElement(OwnerBookingsQueue), owner, seeds);
    const html = queue([{ key, data: page([makeBooking({ customerNotes: 'First visit' })]) }]);
    assert.ok(html.includes('First visit'));
    assert.ok(html.includes(strings.owner.cancelOwnerAction));
    assert.ok(!html.includes(strings.owner.markCompleted), 'time rules are not met yet');
    assert.ok(queue().includes('aria-busy="true"'));
    assert.ok(queue([{ key, data: page([]) }]).includes(strings.owner.emptyBookingsTitle));
  });

  it('shows payment history with the recorded status and refund', () => {
    const html = render(createElement(OwnerBookingsQueue, { initialTab: 'payments' }), owner, [
      { key: ['owner-bookings', 'payments', 1], data: page([refunded]) },
    ]);
    assert.ok(html.includes('Hot Stone Massage'));
    assert.ok(html.includes(strings.status.payment.REFUNDED));
    assert.ok(html.includes('Refunded $95.00'));
  });

  it('sends only edited address parts so unrelated saves do not geocode again', () => {
    const saved = makeBusiness();
    const same = {
      addressLine1: saved.addressLine1,
      addressLine2: '',
      city: saved.city,
      state: saved.state,
      postalCode: saved.postalCode,
    };
    assert.deepEqual(changedAddress(same, saved), {});
    assert.deepEqual(changedAddress({ ...same, postalCode: '78701 ' }, saved), {
      postalCode: '78701',
    });
  });
});

describe('role-based access', () => {
  const secret = createElement('p', null, 'private dashboard content');
  const ownerArea = createElement(OwnerShell, null, secret);
  const customerArea = createElement(CustomerShell, null, secret);

  it('renders nothing private for guests', () => {
    for (const area of [ownerArea, customerArea]) {
      assert.ok(!render(area, null).includes('private dashboard content'));
    }
  });

  it('keeps customers out of the owner portal and lets owners use both areas', () => {
    const blocked = render(ownerArea, customer);
    assert.ok(blocked.includes(strings.guard.restrictedTitle));
    assert.ok(!blocked.includes('private dashboard content'));
    assert.ok(render(customerArea, customer).includes('private dashboard content'));
    assert.ok(render(ownerArea, owner).includes('private dashboard content'));
    assert.ok(render(customerArea, owner).includes('private dashboard content'));
  });
});
