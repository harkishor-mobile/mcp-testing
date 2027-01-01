import type {
  BusinessHoursItem,
  OwnerBusinessIdentity,
  PublicBusinessProfile,
  PublicBusinessService,
} from '@/types/discovery';

export interface GroupedServiceSection {
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  services: PublicBusinessService[];
}

export function groupServicesByCategory(
  services: readonly PublicBusinessService[],
): GroupedServiceSection[] {
  const map = new Map<string, GroupedServiceSection>();
  for (const service of services) {
    const existing = map.get(service.category.id);
    if (existing) {
      existing.services.push(service);
    } else {
      map.set(service.category.id, {
        categoryId: service.category.id,
        categoryName: service.category.name,
        categorySlug: service.category.slug,
        services: [service],
      });
    }
  }
  return Array.from(map.values());
}

/**
 * Formats HH:mm (24h local time) into human-readable 12-hour format (e.g. "09:00" -> "9:00 AM").
 */
export function formatTime24To12(time24: string | null): string {
  if (!time24) return '';
  const match = /^(\d{1,2}):(\d{2})$/.exec(time24.trim());
  if (!match) return time24;
  const hour24 = Number(match[1]);
  const minute = match[2] ?? '00';
  if (!Number.isFinite(hour24) || hour24 < 0 || hour24 > 23) return time24;
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${minute} ${suffix}`;
}

export function sortWeeklyHours(hours: readonly BusinessHoursItem[]): BusinessHoursItem[] {
  const byDay = new Map<number, BusinessHoursItem>();
  for (const item of hours) {
    byDay.set(item.dayOfWeek, item);
  }
  return [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => {
    return (
      byDay.get(dayOfWeek) ?? {
        dayOfWeek,
        openTime: null,
        closeTime: null,
        isClosed: true,
      }
    );
  });
}

export function getTodayChicagoWeekday(): number {
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago',
    weekday: 'short',
  }).format(new Date());
  const lookup: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return lookup[weekday] ?? 0;
}

export function isOwnBusinessProfile(
  profile: Pick<PublicBusinessProfile, 'id' | 'slug'>,
  ownerBusiness: OwnerBusinessIdentity | null | undefined,
): boolean {
  if (!ownerBusiness) return false;
  return ownerBusiness.id === profile.id || ownerBusiness.slug === profile.slug;
}

const JSON_LD_DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

/**
 * Generates Schema.org LocalBusiness JSON-LD object safely (serialize with `<` escaped).
 */
export function buildLocalBusinessJsonLd(
  business: PublicBusinessProfile,
  appUrl: string,
): Record<string, unknown> {
  const cover = business.images.find((img) => img.isCover) ?? business.images[0] ?? null;
  const openingHoursSpecification = business.hours
    .filter((h) => !h.isClosed && h.openTime && h.closeTime)
    .map((h) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: JSON_LD_DAYS[h.dayOfWeek] ?? 'Monday',
      opens: h.openTime,
      closes: h.closeTime,
    }));

  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: business.name,
    description: business.description,
    url: `${appUrl.replace(/\/+$/, '')}/businesses/${encodeURIComponent(business.slug)}`,
    telephone: business.phone,
    email: business.email,
    ...(cover ? { image: cover.imageUrl } : {}),
    address: {
      '@type': 'PostalAddress',
      streetAddress: business.addressLine2
        ? `${business.addressLine1}, ${business.addressLine2}`
        : business.addressLine1,
      addressLocality: business.city,
      addressRegion: business.state,
      postalCode: business.postalCode,
      addressCountry: business.country,
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: business.latitude,
      longitude: business.longitude,
    },
    ...(business.reviewCount > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: business.averageRating,
            reviewCount: business.reviewCount,
          },
        }
      : {}),
    ...(openingHoursSpecification.length > 0 ? { openingHoursSpecification } : {}),
  };
}

export function safeJsonLdString(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
