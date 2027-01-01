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

export interface BusinessCategorySummary {
  id: string;
  name: string;
  slug: string;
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
  categories: BusinessCategorySummary[];
}

export interface BusinessHoursItem {
  dayOfWeek: number;
  openTime: string | null;
  closeTime: string | null;
  isClosed: boolean;
}

export interface PublicBusinessService {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  priceCents: number;
  currency: string;
  imageUrl: string | null;
  displayOrder: number;
  category: BusinessCategorySummary;
}

export interface PublicBusinessProfile {
  id: string;
  name: string;
  slug: string;
  description: string;
  phone: string;
  email: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
  isVerified: boolean;
  cancellationHours: number;
  slotIntervalMinutes: number;
  minLeadTimeMinutes: number;
  bufferMinutes: number;
  maxAdvanceDays: number;
  averageRating: number;
  reviewCount: number;
  categories: BusinessCategorySummary[];
  images: BusinessImage[];
  hours: BusinessHoursItem[];
  services: PublicBusinessService[];
}

export interface PublicReviewAuthor {
  firstName: string;
  lastInitial: string;
}

export interface PublicReview {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  author: PublicReviewAuthor;
}

export type ReviewSortOption = 'newest' | 'highest' | 'lowest';

export interface ListReviewsParams {
  page?: number;
  limit?: number;
  search?: string;
  minRating?: number;
  sort?: ReviewSortOption;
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

export interface OwnerBusinessIdentity {
  id: string;
  slug: string;
}
