import { api } from '@/lib/api-client';
import type { PaginatedData } from '@/types/api';
import type {
  CategoryItem,
  NormalizedAddress,
  PublicBusinessCard,
  SearchBusinessesParams,
} from '@/types/discovery';

function toQueryString(params: Record<string, string | number | undefined>): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && String(value).trim().length > 0) {
      qs.set(key, String(value));
    }
  }
  const built = qs.toString();
  return built ? `?${built}` : '';
}

/**
 * Typed discovery API helpers prepared for NK-12.
 * All location autocomplete requests go through the NearKart backend proxy —
 * GEOAPIFY_API_KEY is never exposed to the browser.
 */
export const discoveryApi = {
  listCategories(signal?: AbortSignal): Promise<CategoryItem[]> {
    return api.get<CategoryItem[]>('/categories', { skipAuth: true, signal });
  },

  searchBusinesses(
    params: SearchBusinessesParams = {},
    signal?: AbortSignal,
  ): Promise<PaginatedData<PublicBusinessCard>> {
    const query = toQueryString({
      q: params.q,
      search: params.search,
      category: params.category,
      city: params.city,
      lat: params.lat,
      lng: params.lng,
      radiusMiles: params.radiusMiles,
      minPriceCents: params.minPriceCents,
      maxPriceCents: params.maxPriceCents,
      minRating: params.minRating,
      sort: params.sort,
      sortBy: params.sortBy,
      sortOrder: params.sortOrder,
      page: params.page,
      limit: params.limit,
    });
    return api.get<PaginatedData<PublicBusinessCard>>(`/businesses${query}`, {
      skipAuth: true,
      signal,
    });
  },

  autocompleteAddress(
    q: string,
    limit = 5,
    signal?: AbortSignal,
  ): Promise<NormalizedAddress[]> {
    const query = toQueryString({ q: q.trim(), limit });
    return api.get<NormalizedAddress[]>(`/location/autocomplete${query}`, {
      skipAuth: true,
      signal,
    });
  },
};
