/**
 * Public, browser-safe NearKart site & runtime configuration.
 * NEVER place secret keys (Stripe secret, JWT, Geoapify, SMTP, OTP_HASH_SECRET, Cloudinary) here.
 */
export const siteConfig = {
  name: 'NearKart',
  tagline: 'Discover, Compare & Book Local Beauty and Wellness Services',
  market: 'Greater Austin, Texas',
  currency: 'USD' as const,
  timezone: 'America/Chicago' as const,
  timezoneLabel: 'Austin time',
  appUrl: process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
  apiBaseUrl: (process.env.NEXT_PUBLIC_API_BASE_URL ?? '/api/v1').replace(/\/+$/, ''),
  maxImageUploadBytes: 4_194_304, // 4 MB standard (NEW-9)
  // Outbound email & OTP delivery is intentionally deferred (NK-20).
  // Flip to "true" only when NK-19 reactivates a verified sender domain.
  emailDeliveryEnabled: process.env.NEXT_PUBLIC_EMAIL_DELIVERY_ENABLED === 'true',
} as const;
