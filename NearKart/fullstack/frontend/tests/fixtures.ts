import type { AuthUser } from '@/types/auth';
import type { BookingView } from '@/types/booking';
import type { OwnerBusinessProfile } from '@/types/dashboard';

export function makeUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    id: 'user-1',
    email: 'ava@example.test',
    firstName: 'Ava',
    lastName: 'Reed',
    phone: null,
    role: 'CUSTOMER',
    avatarUrl: null,
    emailVerified: true,
    hasBusiness: false,
    createdAt: '2027-01-01T00:00:00.000Z',
    ...overrides,
  };
}

export function makeBooking(overrides: Partial<BookingView> = {}): BookingView {
  const startAt = overrides.startAt ?? '2027-06-20T15:00:00.000Z';
  return {
    id: 'booking-1',
    bookingNumber: 'NK-2027-000001',
    businessId: 'business-1',
    businessName: 'Glow Studio',
    businessSlug: 'glow-studio',
    serviceId: 'service-1',
    customerId: 'user-1',
    serviceNameSnapshot: 'Signature Facial',
    serviceDurationMinutesSnapshot: 60,
    cancellationHoursSnapshot: 24,
    bufferMinutesSnapshot: 0,
    startAt,
    endAt: new Date(Date.parse(startAt) + 3_600_000).toISOString(),
    timezone: 'America/Chicago',
    subtotalCents: 9500,
    taxCents: 0,
    platformFeeCents: 0,
    totalCents: 9500,
    currency: 'USD',
    status: 'CONFIRMED',
    customerNotes: null,
    cancellationReason: null,
    cancelledAt: null,
    completedAt: null,
    noShowMarkedAt: null,
    autoCompleted: false,
    expiresAt: null,
    createdAt: '2027-06-01T00:00:00.000Z',
    updatedAt: '2027-06-01T00:00:00.000Z',
    payment: {
      id: 'payment-1',
      status: 'SUCCEEDED',
      amountCents: 9500,
      refundedAmountCents: 0,
      currency: 'USD',
      paidAt: '2027-06-01T00:01:00.000Z',
      refundedAt: null,
      failureReason: null,
      anomalyFlag: false,
    },
    refunds: [],
    ...overrides,
  };
}

export function makeBusiness(overrides: Partial<OwnerBusinessProfile> = {}): OwnerBusinessProfile {
  return {
    id: 'business-1',
    name: 'Glow Studio',
    slug: 'glow-studio',
    description: 'Skin care studio in Austin.',
    phone: '+15125550123',
    email: 'hello@example.test',
    addressLine1: '1200 S Congress Ave',
    addressLine2: null,
    city: 'Austin',
    state: 'TX',
    postalCode: '78704',
    country: 'US',
    latitude: 30.25,
    longitude: -97.75,
    timezone: 'America/Chicago',
    status: 'ACTIVE',
    isVerified: true,
    submittedForReviewAt: null,
    approvedAt: null,
    cancellationHours: 24,
    slotIntervalMinutes: 15,
    minLeadTimeMinutes: 60,
    bufferMinutes: 0,
    maxAdvanceDays: 90,
    averageRating: 0,
    reviewCount: 0,
    categories: [{ id: 'category-1', name: 'Skin Care', slug: 'skin-care' }],
    images: [],
    readiness: {
      hasGeocodedAddress: true,
      hasActiveService: true,
      hasOperatingHours: true,
      readyForReview: true,
    },
    ...overrides,
  };
}
