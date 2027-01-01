import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { strings } from '@/config/strings';
import {
  buildLocalBusinessJsonLd,
  formatTime24To12,
  groupServicesByCategory,
  isOwnBusinessProfile,
  safeJsonLdString,
  sortWeeklyHours,
} from '@/lib/business-helpers';
import {
  countActiveFilters,
  EMPTY_SEARCH_FILTERS,
  parseSearchFilterState,
  serializeSearchFilterState,
  toSearchApiParams,
} from '@/lib/search-params';
import type { PublicBusinessProfile } from '@/types/discovery';

const sampleProfile: PublicBusinessProfile = {
  id: 'biz-1',
  name: 'Austin Glow </script> Studio',
  slug: 'austin-glow-studio',
  description: 'Botanical facials and massage therapy in South Congress.',
  phone: '+15125550123',
  email: 'hello@austinglow.example',
  addressLine1: '1200 S Congress Ave',
  addressLine2: 'Suite 200',
  city: 'Austin',
  state: 'TX',
  postalCode: '78704',
  country: 'US',
  latitude: 30.2512,
  longitude: -97.7494,
  timezone: 'America/Chicago',
  isVerified: true,
  cancellationHours: 24,
  slotIntervalMinutes: 15,
  minLeadTimeMinutes: 60,
  bufferMinutes: 0,
  maxAdvanceDays: 90,
  averageRating: 4.8,
  reviewCount: 12,
  categories: [{ id: 'cat-1', name: 'Facials', slug: 'facials' }],
  images: [
    {
      id: 'img-1',
      imageUrl: 'https://res.cloudinary.com/demo/image/upload/cover.jpg',
      thumbnailUrl: 'https://res.cloudinary.com/demo/image/upload/thumb.jpg',
      altText: 'Studio interior',
      displayOrder: 0,
      isCover: true,
    },
  ],
  hours: [
    { dayOfWeek: 1, openTime: '09:00', closeTime: '18:00', isClosed: false },
    { dayOfWeek: 0, openTime: null, closeTime: null, isClosed: true },
  ],
  services: [
    {
      id: 'svc-1',
      name: 'Signature Facial',
      description: '60 minute facial',
      durationMinutes: 60,
      priceCents: 9500,
      currency: 'USD',
      imageUrl: null,
      displayOrder: 0,
      category: { id: 'cat-1', name: 'Facials', slug: 'facials' },
    },
    {
      id: 'svc-2',
      name: 'Deep Tissue Massage',
      description: null,
      durationMinutes: 90,
      priceCents: 13500,
      currency: 'USD',
      imageUrl: null,
      displayOrder: 1,
      category: { id: 'cat-2', name: 'Massage', slug: 'massage' },
    },
    {
      id: 'svc-3',
      name: 'Express Glow',
      description: null,
      durationMinutes: 30,
      priceCents: 6000,
      currency: 'USD',
      imageUrl: null,
      displayOrder: 2,
      category: { id: 'cat-1', name: 'Facials', slug: 'facials' },
    },
  ],
};

describe('search-params (URL sync & API mapping)', () => {
  it('parses valid query params and clamps unsafe values', () => {
    const parsed = parseSearchFilterState(
      new URLSearchParams(
        'q=facial&category=FACIALS&lat=30.2672&lng=-97.7431&location=Austin&radiusMiles=25&minPrice=50&maxPrice=200&minRating=4.5&sort=rating&page=2',
      ),
    );
    assert.equal(parsed.q, 'facial');
    assert.equal(parsed.category, 'facials');
    assert.equal(parsed.radiusMiles, 25);
    assert.equal(parsed.minRating, 4.5);
    assert.equal(parsed.sort, 'rating');
    assert.equal(parsed.page, 2);
    assert.equal(countActiveFilters(parsed), 5);

    const apiParams = toSearchApiParams(parsed);
    assert.equal(apiParams.minPriceCents, 5000);
    assert.equal(apiParams.maxPriceCents, 20000);
    assert.equal(apiParams.radiusMiles, 25);
    assert.equal(apiParams.limit, 12);
  });

  it('drops distance sort when coordinates are missing and round-trips defaults cleanly', () => {
    const noCoords = parseSearchFilterState(new URLSearchParams('sort=distance&radiusMiles=999&lat=999'));
    assert.equal(noCoords.lat, undefined);
    assert.equal(noCoords.sort, 'relevance');
    assert.equal(noCoords.radiusMiles, 15);
    assert.equal(serializeSearchFilterState(EMPTY_SEARCH_FILTERS), '');
  });

  it('serializes non-default params and restores them losslessly', () => {
    const state = {
      ...EMPTY_SEARCH_FILTERS,
      q: 'massage',
      category: 'massage',
      minPriceDollars: '40',
      sort: 'price' as const,
      page: 3,
    };
    const qs = serializeSearchFilterState(state);
    const restored = parseSearchFilterState(new URLSearchParams(qs));
    assert.deepEqual(restored, state);
  });
});

describe('business-helpers', () => {
  it('groups services by category preserving order', () => {
    const groups = groupServicesByCategory(sampleProfile.services);
    assert.equal(groups.length, 2);
    assert.equal(groups[0]?.categoryName, 'Facials');
    assert.equal(groups[0]?.services.length, 2);
    assert.equal(groups[1]?.categoryName, 'Massage');
  });

  it('formats 24-hour times and fills missing weekdays as closed', () => {
    assert.equal(formatTime24To12('09:00'), '9:00 AM');
    assert.equal(formatTime24To12('12:30'), '12:30 PM');
    assert.equal(formatTime24To12('00:15'), '12:15 AM');
    assert.equal(formatTime24To12('18:00'), '6:00 PM');

    const week = sortWeeklyHours(sampleProfile.hours);
    assert.equal(week.length, 7);
    assert.equal(week[0]?.isClosed, true);
    assert.equal(week[1]?.openTime, '09:00');
    assert.equal(week[6]?.isClosed, true);
  });

  it('detects owner own-listing accurately', () => {
    assert.equal(isOwnBusinessProfile(sampleProfile, { id: 'biz-1', slug: 'other' }), true);
    assert.equal(isOwnBusinessProfile(sampleProfile, { id: 'other', slug: 'austin-glow-studio' }), true);
    assert.equal(isOwnBusinessProfile(sampleProfile, { id: 'other', slug: 'other' }), false);
    assert.equal(isOwnBusinessProfile(sampleProfile, null), false);
  });

  it('builds LocalBusiness JSON-LD and escapes `<` to prevent script break-out', () => {
    const ld = buildLocalBusinessJsonLd(sampleProfile, 'https://nearkart.example/');
    assert.equal(ld['@type'], 'LocalBusiness');
    assert.equal(ld.url, 'https://nearkart.example/businesses/austin-glow-studio');
    const encoded = safeJsonLdString(ld);
    assert.ok(!encoded.includes('</script>'));
    assert.ok(encoded.includes('\\u003c/script>'));
  });

  it('formats review author names without double trailing periods', () => {
    assert.equal(strings.business.reviewAuthor('Devon', 'L.'), 'Devon L.');
    assert.equal(strings.business.reviewAuthor('Maya', 'A'), 'Maya A.');
    assert.equal(strings.business.reviewAuthor('Sam', ''), 'Sam');
    assert.equal(strings.business.reviewAuthor('Alex', '  '), 'Alex');
  });
});
