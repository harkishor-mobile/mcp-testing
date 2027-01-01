'use client';

import { CreditCard } from 'lucide-react';
import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { strings } from '@/config/strings';
import { useNow } from '@/hooks/use-now';
import { useResumePayment } from '@/hooks/use-resume-payment';
import { formatInChicagoTime, formatUsdFromCents } from '@/lib/formatters';
import { routes } from '@/lib/routes';
import type { BookingView } from '@/types/booking';

/** One clear next step for a booking that is held but not paid: shown until the hold ends. */
export function PaymentDueCard({ booking }: { booking: BookingView }) {
  const nowMs = useNow();
  const { resume, resuming, error } = useResumePayment();
  if (nowMs === null || !booking.expiresAt || Date.parse(booking.expiresAt) <= nowMs) return null;
  const minutesLeft = Math.ceil((Date.parse(booking.expiresAt) - nowMs) / 60_000);

  return (
    <section
      aria-label={strings.dashboard.paymentDueTitle}
      className="nk-animate-fade-up rounded-2xl border border-accent bg-accent-soft p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-foreground">
            {strings.dashboard.paymentDueTitle}
          </h3>
          <p className="mt-1 text-sm text-secondary">
            {`${booking.serviceNameSnapshot} · ${formatInChicagoTime(booking.startAt, { timeZone: booking.timezone })}`}
          </p>
          <p className="mt-1 text-sm font-medium text-accent-strong">
            {strings.dashboard.paymentDueHold(minutesLeft)}
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="outline" asChild>
            <Link href={routes.dashboard.booking(booking.id)}>{strings.dashboard.viewDetails}</Link>
          </Button>
          <Button
            type="button"
            variant="accent"
            isLoading={resuming}
            onClick={() => void resume(booking.id)}
          >
            <CreditCard className="h-4 w-4" aria-hidden="true" />
            {strings.dashboard.payNow(formatUsdFromCents(booking.totalCents))}
          </Button>
        </div>
      </div>
      {error ? (
        <Alert variant="error" className="mt-4">
          {error}
        </Alert>
      ) : null}
    </section>
  );
}
