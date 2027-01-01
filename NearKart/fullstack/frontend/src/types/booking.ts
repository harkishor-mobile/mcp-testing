export type BookingStatus =
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'CANCELLED_BY_CUSTOMER'
  | 'CANCELLED_BY_BUSINESS'
  | 'COMPLETED'
  | 'NO_SHOW'
  | 'EXPIRED';

export type PaymentStatus =
  | 'PENDING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'REFUND_PENDING'
  | 'PARTIALLY_REFUNDED'
  | 'REFUNDED'
  | 'EXPIRED';

export interface AvailableSlot {
  startAtUtc: string;
  endAtUtc: string;
  displayTime: string;
}

export interface AvailabilityResponse {
  timezone: string;
  date: string;
  slots: AvailableSlot[];
}

export interface CreateBookingPayload {
  businessId: string;
  serviceId: string;
  startAt: string;
  customerNotes?: string;
}

export interface BookingRefundView {
  id: string;
  amountCents: number;
  currency: string;
  reason: string;
  status: string;
  succeededAt: string | null;
  createdAt: string;
}

export interface BookingPaymentView {
  id: string;
  status: PaymentStatus | string;
  amountCents: number;
  refundedAmountCents: number;
  currency: string;
  paidAt: string | null;
  refundedAt: string | null;
  failureReason: string | null;
  anomalyFlag: boolean;
}

export interface BookingView {
  id: string;
  bookingNumber: string;
  businessId: string;
  businessName?: string;
  businessSlug?: string;
  serviceId: string;
  customerId: string;
  serviceNameSnapshot: string;
  serviceDurationMinutesSnapshot: number;
  cancellationHoursSnapshot: number;
  bufferMinutesSnapshot: number;
  startAt: string;
  endAt: string;
  timezone: string;
  subtotalCents: number;
  taxCents: number;
  platformFeeCents: number;
  totalCents: number;
  currency: string;
  status: BookingStatus;
  customerNotes: string | null;
  cancellationReason: string | null;
  cancelledAt: string | null;
  completedAt: string | null;
  noShowMarkedAt: string | null;
  autoCompleted: boolean;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  payment: BookingPaymentView | null;
  refunds: BookingRefundView[];
  checkoutUrl?: string;
}

export interface CreateBookingResponse {
  booking: BookingView;
  checkoutUrl: string;
}

export interface ResumeCheckoutResponse {
  booking: BookingView;
  checkoutUrl: string;
}

export type CheckoutResultState =
  | 'verifying'
  | 'confirmed'
  | 'still_processing'
  | 'late_payment_refund'
  | 'cancelled'
  | 'expired'
  | 'payment_failed';
