import type { BusinessSearchSort, SearchBusinessesParams } from '@/types/discovery';

export interface SearchFilterState {
  q: string;
  category: string;
  locationLabel: string;
  lat?: number;
  lng?: number;
  radiusMiles: number;
  minPriceDollars: string;
  maxPriceDollars: string;
  minRating?: number;
  sort: BusinessSearchSort;
  page: number;
}

export const DEFAULT_RADIUS_MILES = 15;
export const DEFAULT_SEARCH_LIMIT = 12;
export const ALLOWED_RADII_MILES = [5, 10, 15, 25, 50] as const;
export const ALLOWED_MIN_RATINGS = [3, 3.5, 4, 4.5] as const;
export const ALLOWED_SORTS: readonly BusinessSearchSort[] = [
  'relevance',
  'distance',
  'rating',
  'price',
  'name',
  'createdAt',
];

function parsePositiveNumber(raw: string | null): number | undefined {
  if (!raw || raw.trim().length === 0) return undefined;
  const num = Number(raw);
  return Number.isFinite(num) && num >= 0 ? num : undefined;
}

function parseCoordinate(raw: string | null, min: number, max: number): number | undefined {
  if (!raw || raw.trim().length === 0) return undefined;
  const num = Number(raw);
  return Number.isFinite(num) && num >= min && num <= max ? num : undefined;
}

/**
 * Parses URLSearchParams into typed discovery filter state with safe allowlist clamping.
 */
export function parseSearchFilterState(params: URLSearchParams): SearchFilterState {
  const rawLat = parseCoordinate(params.get('lat'), -90, 90);
  const rawLng = parseCoordinate(params.get('lng'), -180, 180);
  const hasCoords = rawLat !== undefined && rawLng !== undefined;

  const rawRadius = parsePositiveNumber(params.get('radiusMiles'));
  const radiusMiles =
    rawRadius !== undefined && rawRadius >= 1 && rawRadius <= 50
      ? Math.round(rawRadius)
      : DEFAULT_RADIUS_MILES;

  const rawRating = parsePositiveNumber(params.get('minRating'));
  const minRating =
    rawRating !== undefined && rawRating >= 1 && rawRating <= 5 ? rawRating : undefined;

  const rawSort = params.get('sort') as BusinessSearchSort | null;
  const sort: BusinessSearchSort =
    rawSort && ALLOWED_SORTS.includes(rawSort)
      ? rawSort === 'distance' && !hasCoords
        ? 'relevance'
        : rawSort
      : hasCoords
        ? 'distance'
        : 'relevance';

  const rawPage = parsePositiveNumber(params.get('page'));
  const page = rawPage !== undefined && rawPage >= 1 ? Math.floor(rawPage) : 1;

  const rawMinPrice = params.get('minPrice') ?? '';
  const rawMaxPrice = params.get('maxPrice') ?? '';

  return {
    q: (params.get('q') ?? '').trim(),
    category: (params.get('category') ?? '').trim().toLowerCase(),
    locationLabel: (params.get('location') ?? '').trim(),
    ...(hasCoords ? { lat: rawLat, lng: rawLng } : {}),
    radiusMiles,
    minPriceDollars: parsePositiveNumber(rawMinPrice) !== undefined ? rawMinPrice.trim() : '',
    maxPriceDollars: parsePositiveNumber(rawMaxPrice) !== undefined ? rawMaxPrice.trim() : '',
    ...(minRating !== undefined ? { minRating } : {}),
    sort,
    page,
  };
}

/**
 * Serializes filter state into clean URL query parameters (omits defaults).
 */
export function serializeSearchFilterState(state: SearchFilterState): string {
  const qs = new URLSearchParams();
  if (state.q.trim()) qs.set('q', state.q.trim());
  if (state.category.trim()) qs.set('category', state.category.trim().toLowerCase());
  if (state.lat !== undefined && state.lng !== undefined) {
    qs.set('lat', String(Number(state.lat.toFixed(6))));
    qs.set('lng', String(Number(state.lng.toFixed(6))));
    if (state.locationLabel.trim()) qs.set('location', state.locationLabel.trim());
    if (state.radiusMiles !== DEFAULT_RADIUS_MILES) {
      qs.set('radiusMiles', String(state.radiusMiles));
    }
  }
  if (state.minPriceDollars.trim()) qs.set('minPrice', state.minPriceDollars.trim());
  if (state.maxPriceDollars.trim()) qs.set('maxPrice', state.maxPriceDollars.trim());
  if (state.minRating !== undefined) qs.set('minRating', String(state.minRating));

  const defaultSort = state.lat !== undefined && state.lng !== undefined ? 'distance' : 'relevance';
  if (state.sort !== defaultSort) qs.set('sort', state.sort);
  if (state.page > 1) qs.set('page', String(state.page));

  const built = qs.toString();
  return built ? `?${built}` : '';
}

/**
 * Converts UI filter state into backend SearchBusinessesQueryDto params (USD dollars -> integer cents).
 */
export function toSearchApiParams(state: SearchFilterState): SearchBusinessesParams {
  const minDollars = parsePositiveNumber(state.minPriceDollars || null);
  const maxDollars = parsePositiveNumber(state.maxPriceDollars || null);
  const hasCoords = state.lat !== undefined && state.lng !== undefined;

  const minPriceCents = minDollars !== undefined ? Math.round(minDollars * 100) : undefined;
  const maxPriceCents =
    maxDollars !== undefined && Math.round(maxDollars * 100) >= 50
      ? Math.round(maxDollars * 100)
      : undefined;

  return {
    q: state.q.trim() || undefined,
    category: state.category.trim() || undefined,
    lat: hasCoords ? state.lat : undefined,
    lng: hasCoords ? state.lng : undefined,
    radiusMiles: hasCoords ? state.radiusMiles : undefined,
    minPriceCents,
    maxPriceCents,
    minRating: state.minRating,
    sort: state.sort === 'distance' && !hasCoords ? 'relevance' : state.sort,
    page: state.page,
    limit: DEFAULT_SEARCH_LIMIT,
  };
}

export function countActiveFilters(state: SearchFilterState): number {
  let count = 0;
  if (state.category) count += 1;
  if (state.minPriceDollars) count += 1;
  if (state.maxPriceDollars) count += 1;
  if (state.minRating !== undefined) count += 1;
  if (state.lat !== undefined && state.lng !== undefined && state.radiusMiles !== DEFAULT_RADIUS_MILES) {
    count += 1;
  }
  return count;
}

export const EMPTY_SEARCH_FILTERS: SearchFilterState = {
  q: '',
  category: '',
  locationLabel: '',
  radiusMiles: DEFAULT_RADIUS_MILES,
  minPriceDollars: '',
  maxPriceDollars: '',
  sort: 'relevance',
  page: 1,
};
