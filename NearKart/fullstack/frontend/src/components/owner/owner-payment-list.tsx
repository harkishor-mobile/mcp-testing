import { PaymentStatusBadge } from '@/components/dashboard/status-badges';
import { strings } from '@/config/strings';
import { formatInChicagoTime, formatUsdFromCents } from '@/lib/formatters';
import type { BookingView } from '@/types/booking';

/** Payment records exactly as the backend returns them; nothing is summed or inferred here. */
export function OwnerPaymentList({ bookings }: { bookings: readonly BookingView[] }) {
  return (
    <ul className="divide-y divide-border">
      {bookings.map((booking) => {
        const payment = booking.payment;
        if (!payment) return null;
        return (
          <li
            key={payment.id}
            className="flex flex-col gap-2 py-4 text-sm sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <p className="break-words font-semibold text-foreground">
                {booking.serviceNameSnapshot}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                <span className="font-mono">{booking.bookingNumber}</span>
                {' · '}
                {payment.paidAt
                  ? strings.owner.paidOn(
                      formatInChicagoTime(payment.paidAt, { timeZone: booking.timezone }),
                    )
                  : strings.owner.notPaid}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <PaymentStatusBadge status={payment.status} />
              {payment.refundedAmountCents > 0 ? (
                <span className="text-xs tabular-nums text-secondary">
                  {strings.owner.refundBadge(formatUsdFromCents(payment.refundedAmountCents))}
                </span>
              ) : null}
              <span className="font-semibold tabular-nums text-foreground">
                {formatUsdFromCents(payment.amountCents)}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
