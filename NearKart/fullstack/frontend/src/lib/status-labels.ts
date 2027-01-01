import { strings } from '@/config/strings';

function labelFrom(labels: Readonly<Record<string, string>>, value: string): string {
  return labels[value] ?? strings.status.unknown;
}

export const bookingStatusLabel = (status: string) => labelFrom(strings.status.booking, status);
export const paymentStatusLabel = (status: string | null | undefined) =>
  status ? labelFrom(strings.status.payment, status) : strings.status.noPayment;
export const businessStatusLabel = (status: string) => labelFrom(strings.status.business, status);
export const refundStatusLabel = (status: string) => labelFrom(strings.status.refund, status);
export const refundReasonLabel = (reason: string) => labelFrom(strings.status.refundReason, reason);
