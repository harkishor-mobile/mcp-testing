import { api } from '@/lib/api-client';
import type { ApiSuccessResponse, PaginatedData } from '@/types/api';
import type {
  CategoryItem,
  ListReviewsParams,
  NormalizedAddress,
  OwnerBusinessIdentity,
  PublicBusinessCard,
  PublicBusinessProfile,
  PublicReview,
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

function resolveServerApiBaseUrl(): string {
  const publicBase = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (publicBase && /^https?:\/\//i.test(publicBase)) {
    return publicBase.replace(/\/+$/, '');
  }
  const origin = (process.env.API_ORIGIN ?? 'http://localhost:4000').replace(/\/+$/, '');
  return `${origin}/api/v1`;
}

/**
 * Typed discovery API helpers (NK-12).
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

  getBusinessBySlug(slug: string, signal?: AbortSignal): Promise<PublicBusinessProfile> {
    return api.get<PublicBusinessProfile>(`/businesses/${encodeURIComponent(slug)}`, {
      skipAuth: true,
      signal,
    });
  },

  listBusinessReviews(
    slug: string,
    params: ListReviewsParams = {},
    signal?: AbortSignal,
  ): Promise<PaginatedData<PublicReview>> {
    const query = toQueryString({
      page: params.page,
      limit: params.limit,
      search: params.search,
      minRating: params.minRating,
      sort: params.sort,
    });
    return api.get<PaginatedData<PublicReview>>(
      `/businesses/${encodeURIComponent(slug)}/reviews${query}`,
      { skipAuth: true, signal },
    );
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

  /** Authenticated check so a signed-in BUSINESS_OWNER sees their Book CTA disabled on their own profile. */
  getMyBusinessIdentity(signal?: AbortSignal): Promise<OwnerBusinessIdentity> {
    return api.get<OwnerBusinessIdentity>('/owner/business', { signal });
  },
};

/**
 * Best-effort server-side fetch for SSR metadata and JSON-LD (never throws on unreachable API).
 */
export async function fetchServerBusinessBySlug(
  slug: string,
): Promise<PublicBusinessProfile | null> {
  try {
    const response = await fetch(
      `${resolveServerApiBaseUrl()}/businesses/${encodeURIComponent(slug)}`,
      {
        headers: { Accept: 'application/json' },
        next: { revalidate: 60 },
      },
    );
    if (!response.ok) return null;
    const envelope = (await response.json()) as Partial<ApiSuccessResponse<PublicBusinessProfile>>;
    if (envelope.success !== true || !envelope.data) return null;
    return envelope.data;
  } catch {
    return null;
  }
}

export async function fetchServerCategories(): Promise<CategoryItem[]> {
  try {
    const response = await fetch(`${resolveServerApiBaseUrl()}/categories`, {
      headers: { Accept: 'application/json' },
      next: { revalidate: 300 },
    });
    if (!response.ok) return [];
    const envelope = (await response.json()) as Partial<ApiSuccessResponse<CategoryItem[]>>;
    if (envelope.success !== true || !Array.isArray(envelope.data)) return [];
    return envelope.data;
  } catch {
    return [];
  }
}
