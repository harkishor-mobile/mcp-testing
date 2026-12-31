/**
 * Public, browser-safe NearKart site & runtime configuration.
 * NEVER place secret keys (Stripe secret, JWT, Geoapify, Resend, Cloudinary) here.
 */
export const siteConfig = {
  name: 'NearKart',
  tagline: 'Discover, Compare & Book Local Beauty and Wellness Services',
  market: 'Greater Austin, Texas',
  currency: 'USD' as const,
  timezone: 'America/Chicago' as const,
  appUrl: process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
  apiBaseUrl: (process.env.NEXT_PUBLIC_API_BASE_URL ?? '/api/v1').replace(/\/+$/, ''),
  maxImageUploadBytes: 4_194_304, // 4 MB standard (NEW-9)
} as const;
