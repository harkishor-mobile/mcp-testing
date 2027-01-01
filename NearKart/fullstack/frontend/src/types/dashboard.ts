import type { BookingStatus, BookingView } from '@/types/booking';
import type { BusinessHoursItem, BusinessImage } from '@/types/discovery';

export type BusinessStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'ACTIVE'
  | 'PAUSED'
  | 'SUSPENDED';

export interface OwnerReadinessChecklist {
  hasGeocodedAddress: boolean;
  hasActiveService: boolean;
  hasOperatingHours: boolean;
  readyForReview: boolean;
}

export interface OwnerBusinessProfile {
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
  status: BusinessStatus;
  isVerified: boolean;
  submittedForReviewAt: string | null;
  approvedAt: string | null;
  cancellationHours: 12 | 24 | 48 | number;
  slotIntervalMinutes: 15 | 30 | 60 | number;
  minLeadTimeMinutes: number;
  bufferMinutes: number;
  maxAdvanceDays: number;
  averageRating: number;
  reviewCount: number;
  categories: Array<{ id: string; name: string; slug: string }>;
  images: BusinessImage[];
  readiness: OwnerReadinessChecklist;
}

export interface CreateBusinessPayload {
  name: string;
  description: string;
  categoryIds: string[];
  phone: string;
  email: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
}

export interface UpdateBusinessPayload {
  name?: string;
  description?: string;
  categoryIds?: string[];
  phone?: string;
  email?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  cancellationHours?: 12 | 24 | 48;
  slotIntervalMinutes?: 15 | 30 | 60;
  minLeadTimeMinutes?: number;
  bufferMinutes?: number;
  maxAdvanceDays?: number;
}

export interface PauseBusinessResponse {
  business: OwnerBusinessProfile;
  upcomingConfirmedBookings?: number;
  warning?: string | null;
}

export interface OwnerServiceItem {
  id: string;
  businessId: string;
  categoryId: string;
  category: { id: string; name: string; slug: string };
  name: string;
  description: string | null;
  durationMinutes: number;
  priceCents: number;
  currency: string;
  imageUrl: string | null;
  isActive: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceMutationResult {
  service: OwnerServiceItem;
  businessAutoPaused?: boolean;
  warning?: string | null;
}

export interface CreateServicePayload {
  name: string;
  categoryId: string;
  description?: string;
  durationMinutes: number;
  priceCents: number;
}

export interface UpdateServicePayload {
  name?: string;
  categoryId?: string;
  description?: string;
  durationMinutes?: number;
  priceCents?: number;
  isActive?: boolean;
}

export interface ImpactedBookingWarning {
  id: string;
  bookingNumber: string;
  startAt: string;
  endAt: string;
}

export interface ReplaceHoursResponse {
  hours: BusinessHoursItem[];
  impactedBookings?: ImpactedBookingWarning[];
  warning?: string | null;
}

export interface BlockedTimeItem {
  id: string;
  businessId: string;
  startAt: string;
  endAt: string;
  reason: string | null;
  createdAt: string;
}

export interface CreateBlockedTimeResponse {
  blockedTime: BlockedTimeItem;
  impactedBookings?: ImpactedBookingWarning[];
  warning?: string | null;
}

export interface CancelBookingResult {
  booking: BookingView;
  paymentStatus: string;
  message: string;
}

export interface ListBookingsParams {
  status?: BookingStatus;
  serviceId?: string;
  search?: string;
  fromDate?: string;
  toDate?: string;
  sortBy?: 'createdAt' | 'startAt' | 'endAt' | 'bookingNumber' | 'status';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface CreateReviewPayload {
  rating: number;
  comment?: string;
}
