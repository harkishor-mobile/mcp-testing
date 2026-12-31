export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  displayOrder: number;
  isActive: boolean;
}

export interface NormalizedAddress {
  formattedAddress: string;
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  latitude: number;
  longitude: number;
  placeId?: string;
  withinGreaterAustin: boolean;
}

export interface BusinessImage {
  id: string;
  imageUrl: string;
  thumbnailUrl: string;
  altText: string | null;
  displayOrder: number;
  isCover: boolean;
}

export interface PublicBusinessCard {
  id: string;
  name: string;
  slug: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  isVerified: boolean;
  averageRating: number;
  reviewCount: number;
  startingPriceCents: number | null;
  distanceMiles: number | null;
  coverImage: BusinessImage | null;
  categories: Array<{ id: string; name: string; slug: string }>;
}

export type BusinessSearchSort =
  | 'relevance'
  | 'distance'
  | 'rating'
  | 'price'
  | 'name'
  | 'createdAt';

export interface SearchBusinessesParams {
  q?: string;
  search?: string;
  category?: string;
  city?: string;
  lat?: number;
  lng?: number;
  radiusMiles?: number;
  minPriceCents?: number;
  maxPriceCents?: number;
  minRating?: number;
  sort?: BusinessSearchSort;
  sortBy?: 'name' | 'rating' | 'price' | 'distance' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}
