import { api, apiRequest } from '@/lib/api-client';
import type { PaginatedData } from '@/types/api';
import type { BookingView } from '@/types/booking';
import type {
  BlockedTimeItem,
  CancelBookingResult,
  CreateBlockedTimeResponse,
  CreateBusinessPayload,
  CreateReviewPayload,
  CreateServicePayload,
  ListBookingsParams,
  OwnerBusinessProfile,
  OwnerServiceItem,
  PauseBusinessResponse,
  ReplaceHoursResponse,
  ServiceMutationResult,
  UpdateBusinessPayload,
  UpdateServicePayload,
} from '@/types/dashboard';
import type { BusinessHoursItem, BusinessImage, PublicReview } from '@/types/discovery';

function toQs(params: Record<string, string | number | boolean | undefined>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && String(v).trim().length > 0) {
      qs.set(k, String(v));
    }
  }
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export const customerBookingsApi = {
  listMyBookings(
    params: ListBookingsParams = {},
    signal?: AbortSignal,
  ): Promise<PaginatedData<BookingView>> {
    return api.get<PaginatedData<BookingView>>(
      `/bookings/me${toQs({ ...params })}`,
      { signal },
    );
  },

  cancelBooking(
    bookingId: string,
    reason?: string,
  ): Promise<CancelBookingResult> {
    return apiRequest<CancelBookingResult>(
      `/bookings/${encodeURIComponent(bookingId)}/cancel`,
      {
        method: 'POST',
        body: reason?.trim() ? { reason: reason.trim() } : {},
      },
    );
  },

  submitReview(
    bookingId: string,
    payload: CreateReviewPayload,
  ): Promise<PublicReview> {
    return api.post<PublicReview>(
      `/bookings/${encodeURIComponent(bookingId)}/review`,
      payload,
    );
  },
};

export const ownerApi = {
  getBusiness(signal?: AbortSignal): Promise<OwnerBusinessProfile> {
    return api.get<OwnerBusinessProfile>('/owner/business', { signal });
  },

  createBusiness(payload: CreateBusinessPayload): Promise<OwnerBusinessProfile> {
    return api.post<OwnerBusinessProfile>('/owner/business', payload);
  },

  updateBusiness(payload: UpdateBusinessPayload): Promise<OwnerBusinessProfile> {
    return api.patch<OwnerBusinessProfile>('/owner/business', payload);
  },

  submitForReview(): Promise<OwnerBusinessProfile> {
    return api.post<OwnerBusinessProfile>('/owner/business/submit-for-review');
  },

  pauseBusiness(): Promise<PauseBusinessResponse> {
    return api.post<PauseBusinessResponse>('/owner/business/pause');
  },

  resumeBusiness(): Promise<OwnerBusinessProfile> {
    return api.post<OwnerBusinessProfile>('/owner/business/resume');
  },

  uploadGalleryImage(file: File, altText?: string): Promise<BusinessImage> {
    const formData = new FormData();
    formData.append('file', file);
    if (altText?.trim()) formData.append('altText', altText.trim());
    return api.post<BusinessImage>('/owner/business/images', formData);
  },

  reorderGalleryImages(
    imageIds: string[],
    coverImageId: string,
  ): Promise<BusinessImage[]> {
    return api.patch<BusinessImage[]>('/owner/business/images/reorder', {
      imageIds,
      coverImageId,
    });
  },

  deleteGalleryImage(
    imageId: string,
  ): Promise<{ deletedImageId: string; promotedCoverImageId: string | null }> {
    return api.delete(`/owner/business/images/${encodeURIComponent(imageId)}`);
  },

  listServices(
    params: {
      page?: number;
      limit?: number;
      search?: string;
      categoryId?: string;
      isActive?: boolean;
      sortBy?: 'displayOrder' | 'name' | 'price' | 'duration' | 'createdAt';
    } = {},
    signal?: AbortSignal,
  ): Promise<PaginatedData<OwnerServiceItem>> {
    return api.get<PaginatedData<OwnerServiceItem>>(
      `/owner/services${toQs(params)}`,
      { signal },
    );
  },

  createService(payload: CreateServicePayload): Promise<OwnerServiceItem> {
    return api.post<OwnerServiceItem>('/owner/services', payload);
  },

  updateService(
    serviceId: string,
    payload: UpdateServicePayload,
  ): Promise<ServiceMutationResult> {
    return api.patch<ServiceMutationResult>(
      `/owner/services/${encodeURIComponent(serviceId)}`,
      payload,
    );
  },

  reorderServices(serviceIds: string[]): Promise<OwnerServiceItem[]> {
    return api.patch<OwnerServiceItem[]>('/owner/services/reorder', { serviceIds });
  },

  uploadServiceImage(serviceId: string, file: File): Promise<OwnerServiceItem> {
    const formData = new FormData();
    formData.append('file', file);
    return api.post<OwnerServiceItem>(
      `/owner/services/${encodeURIComponent(serviceId)}/image`,
      formData,
    );
  },

  deleteServiceImage(serviceId: string): Promise<OwnerServiceItem> {
    return api.delete<OwnerServiceItem>(
      `/owner/services/${encodeURIComponent(serviceId)}/image`,
    );
  },

  deactivateService(serviceId: string): Promise<ServiceMutationResult> {
    return api.delete<ServiceMutationResult>(
      `/owner/services/${encodeURIComponent(serviceId)}`,
    );
  },

  getHours(signal?: AbortSignal): Promise<BusinessHoursItem[]> {
    return api.get<BusinessHoursItem[]>('/owner/availability/hours', { signal });
  },

  replaceHours(hours: BusinessHoursItem[]): Promise<ReplaceHoursResponse> {
    return api.put<ReplaceHoursResponse>('/owner/availability/hours', {
      hours: hours.map((h) => ({
        dayOfWeek: h.dayOfWeek,
        isClosed: h.isClosed,
        openTime: h.isClosed ? null : h.openTime,
        closeTime: h.isClosed ? null : h.closeTime,
      })),
    });
  },

  listBlockedTimes(
    params: { page?: number; limit?: number; includePast?: boolean; search?: string } = {},
    signal?: AbortSignal,
  ): Promise<PaginatedData<BlockedTimeItem>> {
    return api.get<PaginatedData<BlockedTimeItem>>(
      `/owner/availability/blocked-times${toQs(params)}`,
      { signal },
    );
  },

  createBlockedTime(payload: {
    startAt: string;
    endAt: string;
    reason?: string;
  }): Promise<CreateBlockedTimeResponse> {
    return api.post<CreateBlockedTimeResponse>(
      '/owner/availability/blocked-times',
      payload,
    );
  },

  deleteBlockedTime(id: string): Promise<{ deletedId: string }> {
    return api.delete(`/owner/availability/blocked-times/${encodeURIComponent(id)}`);
  },

  listOwnerBookings(
    params: ListBookingsParams = {},
    signal?: AbortSignal,
  ): Promise<PaginatedData<BookingView>> {
    return api.get<PaginatedData<BookingView>>(
      `/owner/bookings${toQs({ ...params })}`,
      { signal },
    );
  },

  cancelOwnerBooking(
    bookingId: string,
    reason?: string,
  ): Promise<CancelBookingResult> {
    return api.post<CancelBookingResult>(
      `/owner/bookings/${encodeURIComponent(bookingId)}/cancel`,
      reason?.trim() ? { reason: reason.trim() } : {},
    );
  },

  markCompleted(bookingId: string): Promise<BookingView> {
    return api.post<BookingView>(
      `/owner/bookings/${encodeURIComponent(bookingId)}/complete`,
    );
  },

  markNoShow(bookingId: string): Promise<BookingView> {
    return api.post<BookingView>(
      `/owner/bookings/${encodeURIComponent(bookingId)}/no-show`,
    );
  },
};
