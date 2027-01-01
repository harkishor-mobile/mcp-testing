import { siteConfig } from '@/config/site';

/**
 * Formats integer USD cents into display currency (e.g. 9500 -> "$95.00").
 * Never used to calculate authoritative payment totals — display only.
 */
export function formatUsdFromCents(cents: number): string {
  const safeCents = Number.isFinite(cents) ? cents : 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: siteConfig.currency,
  }).format(safeCents / 100);
}

/**
 * Formats a UTC ISO string or Date in NearKart's primary timezone (America/Chicago).
 */
export function formatInChicagoTime(
  value: string | Date,
  options?: Intl.DateTimeFormatOptions,
): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat('en-US', {
    timeZone: siteConfig.timezone,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    ...options,
  }).format(date);
}

/**
 * Formats service duration in minutes (e.g. 90 -> "1 hr 30 min").
 */
export function formatDurationMinutes(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return '0 min';
  }
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins} min`;
  if (mins === 0) return `${hrs} hr`;
  return `${hrs} hr ${mins} min`;
}

export function formatDistanceMiles(miles: number): string {
  return `${miles.toFixed(1)} mi`;
}

/** Shows the market's timezone by its everyday name ("Austin time") instead of its technical id. */
export function formatTimezone(timezone: string): string {
  return timezone === siteConfig.timezone ? siteConfig.timezoneLabel : timezone;
}
