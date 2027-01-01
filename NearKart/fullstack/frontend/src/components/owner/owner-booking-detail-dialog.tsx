import { DetailItem } from '@/components/dashboard/detail-item';
import { BookingStatusBadge, PaymentStatusBadge } from '@/components/dashboard/status-badges';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { strings } from '@/config/strings';
import { formatDurationMinutes, formatInChicagoTime, formatUsdFromCents, formatTimezone } from '@/lib/formatters';
import { refundReasonLabel, refundStatusLabel } from '@/lib/status-labels';
import type { BookingView } from '@/types/booking';

/** Read-only view of one booking. List rows already carry the full booking, payment and refunds. */
export function OwnerBookingDetailDialog({
  booking,
  onClose,
}: {
  booking: BookingView;
  onClose: () => void;
}) {
  const format = (value: string) => formatInChicagoTime(value, { timeZone: booking.timezone });
  const payment = booking.payment;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{strings.owner.bookingDetailTitle}</DialogTitle>
          <DialogDescription className="font-mono">{booking.bookingNumber}</DialogDescription>
        </DialogHeader>
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <DetailItem label={strings.checkoutResult.serviceLabel}>
            {`${booking.serviceNameSnapshot} (${formatDurationMinutes(booking.serviceDurationMinutesSnapshot)})`}
          </DetailItem>
          <DetailItem label={strings.dashboard.tabsLabel}>
            <BookingStatusBadge status={booking.status} />
          </DetailItem>
          <DetailItem label={strings.dashboard.appointmentLabel}>
            {`${format(booking.startAt)} (${formatTimezone(booking.timezone)})`}
          </DetailItem>
          <DetailItem label={strings.checkoutResult.totalLabel}>
            <span className="tabular-nums">{formatUsdFromCents(booking.totalCents)}</span>
          </DetailItem>
          <DetailItem label={strings.dashboard.paymentStatusLabel}>
            <PaymentStatusBadge status={payment?.status} />
          </DetailItem>
          {payment?.paidAt ? (
            <DetailItem label={strings.dashboard.paidOnLabel}>{format(payment.paidAt)}</DetailItem>
          ) : null}
          {payment && payment.refundedAmountCents > 0 ? (
            <DetailItem label={strings.dashboard.amountRefundedLabel}>
              <span className="tabular-nums">{formatUsdFromCents(payment.refundedAmountCents)}</span>
            </DetailItem>
          ) : null}
          {booking.customerNotes ? (
            <DetailItem label={strings.owner.customerNotesLabel}>{booking.customerNotes}</DetailItem>
          ) : null}
          {booking.cancellationReason ? (
            <DetailItem label={strings.dashboard.cancellationReasonLabel}>
              {booking.cancellationReason}
            </DetailItem>
          ) : null}
        </dl>
        {booking.refunds.length > 0 ? (
          <div className="border-t border-border pt-4 text-sm">
            <h3 className="font-semibold text-foreground">{strings.dashboard.refundsHeading}</h3>
            <ul className="mt-2 space-y-2 text-secondary">
              {booking.refunds.map((refund) => (
                <li key={refund.id} className="flex flex-wrap justify-between gap-2">
                  <span>{`${refundReasonLabel(refund.reason)} · ${refundStatusLabel(refund.status)}`}</span>
                  <span className="tabular-nums">{formatUsdFromCents(refund.amountCents)}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
