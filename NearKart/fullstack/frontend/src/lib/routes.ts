/**
 * Centralized typed route helpers for NearKart App Router.
 */
export const routes = {
  home: '/',
  search: '/search',
  categories: '/categories',
  howItWorks: '/how-it-works',
  help: '/help',
  business: (slug: string) => `/businesses/${encodeURIComponent(slug)}`,
  book: (businessSlug: string, serviceId?: string) =>
    serviceId
      ? `/book/${encodeURIComponent(businessSlug)}?serviceId=${encodeURIComponent(serviceId)}`
      : `/book/${encodeURIComponent(businessSlug)}`,
  checkoutResult: '/checkout/result',
  policies: {
    cancellation: '/policies/cancellation',
    privacy: '/policies/privacy',
    terms: '/policies/terms',
  },
  auth: {
    login: '/login',
    register: '/register',
    registerBusiness: '/register?role=business',
    forgotPassword: '/forgot-password',
    resetPassword: '/reset-password',
    verifyEmail: '/verify-email',
  },
  dashboard: {
    home: '/dashboard',
    bookings: '/dashboard/bookings',
    bookingsTab: (tab: 'upcoming' | 'pending' | 'past' | 'cancelled') =>
      `/dashboard/bookings?tab=${tab}`,
    booking: (id: string) => `/dashboard/bookings/${encodeURIComponent(id)}`,
    profile: '/dashboard/profile',
  },
  owner: {
    home: '/owner',
    onboarding: '/owner/onboarding',
    business: '/owner/business',
    services: '/owner/services',
    availability: '/owner/availability',
    bookings: '/owner/bookings',
    bookingsView: (view: 'upcoming' | 'needsUpdate' | 'completed') =>
      `/owner/bookings?view=${view}`,
    payments: '/owner/bookings?tab=payments',
    profile: '/owner/profile',
  },
} as const;
