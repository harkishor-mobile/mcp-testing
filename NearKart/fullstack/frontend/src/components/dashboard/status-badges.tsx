import { Badge } from '@/components/ui/badge';
import {
  bookingStatusBadgeVariant,
  businessStatusBadgeVariant,
  paymentStatusBadgeVariant,
} from '@/lib/dashboard-helpers';
import { bookingStatusLabel, businessStatusLabel, paymentStatusLabel } from '@/lib/status-labels';
import type { BookingStatus } from '@/types/booking';

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return <Badge variant={bookingStatusBadgeVariant(status)}>{bookingStatusLabel(status)}</Badge>;
}

export function PaymentStatusBadge({ status }: { status: string | null | undefined }) {
  return <Badge variant={paymentStatusBadgeVariant(status)}>{paymentStatusLabel(status)}</Badge>;
}

export function BusinessStatusBadge({ status }: { status: string }) {
  return <Badge variant={businessStatusBadgeVariant(status)}>{businessStatusLabel(status)}</Badge>;
}
