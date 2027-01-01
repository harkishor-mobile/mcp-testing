import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import {
  BookingStatus,
  NotificationStatus,
  PaymentStatus,
  RefundStatus,
} from '@prisma/client';
import { formatLocalDisplayTime } from '../../common/utils/timezone.util';
import { PrismaService } from '../../prisma/prisma.service';
import {
  MAX_NOTIFICATION_RETRY_ATTEMPTS,
  NOTIFICATION_RETRY_WINDOW_MS,
  NotificationsService,
  RETRYABLE_EMAIL_EVENT_TYPES,
} from '../notifications/notifications.service';
import {
  buildBookingCancelledCustomerEmail,
  buildBookingCancelledOwnerEmail,
  buildBookingConfirmedCustomerEmail,
  buildBookingConfirmedOwnerEmail,
  buildBookingExpiredEmail,
  buildLatePaymentRefundEmail,
  buildPaymentFailedEmail,
  buildRefundProcessedEmail,
  type BookingEmailContext,
  type RenderedEmailTemplate,
} from '../notifications/notifications.templates';
import {
  formatBusinessLocation,
  formatDurationLabel,
  mapRefundReasonLabel,
} from './payment-email-context.util';
import { PricingService } from './pricing.service';

const RETRY_LEASE_MS = 5 * 60_000;

function extractRefundIdFromSourceEventId(sourceEventId: string): string | null {
  const match = sourceEventId.match(/^refund:([^:]+):(initiated|succeeded)$/);
  return match ? match[1] : null;
}

/**
 * Database-backed retry sweeper for eligible FAILED payment/booking/refund emails (NK-18).
 * - Maximum 5 attempts within 24 hours from initial NotificationLog creation.
 * - Uses atomic lease update on nextRetryAt to prevent duplicate sends across instances.
 * - Re-renders emails strictly from authoritative DB state (zero HTML/PII stored in logs).
 * - Never retries auth OTP emails or notifications already accepted by Gmail SMTP (status = SENT).
 */
@Injectable()
export class NotificationRetryService {
  private readonly logger = new Logger(NotificationRetryService.name);
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
    private readonly pricingService: PricingService,
  ) {}

  @Cron('*/10 * * * *', { timeZone: 'America/Chicago' })
  async retryFailedEmails(): Promise<{
    scannedCount: number;
    retriedCount: number;
    sentCount: number;
    skippedCount: number;
  }> {
    if (this.running || !this.notificationsService.isEmailDeliveryEnabled()) {
      return { scannedCount: 0, retriedCount: 0, sentCount: 0, skippedCount: 0 };
    }
    this.running = true;
    try {
      return await this.runRetrySweep();
    } finally {
      this.running = false;
    }
  }

  private async runRetrySweep(): Promise<{
    scannedCount: number;
    retriedCount: number;
    sentCount: number;
    skippedCount: number;
  }> {
    const now = new Date();
    const windowCutoff = new Date(now.getTime() - NOTIFICATION_RETRY_WINDOW_MS);

    const candidates = await this.prisma.notificationLog.findMany({
      where: {
        status: NotificationStatus.FAILED,
        eventType: { in: [...RETRYABLE_EMAIL_EVENT_TYPES] },
        attemptCount: { lt: MAX_NOTIFICATION_RETRY_ATTEMPTS },
        createdAt: { gte: windowCutoff },
        nextRetryAt: { not: null, lte: now },
        bookingId: { not: null },
      },
      orderBy: { nextRetryAt: 'asc' },
      take: 25,
    });

    let retriedCount = 0;
    let sentCount = 0;
    let skippedCount = 0;

    for (const row of candidates) {
      if (!row.bookingId) {
        skippedCount += 1;
        continue;
      }

      // Claim atomically with a short lease so concurrent workers do not double-send.
      const leaseUntil = new Date(now.getTime() + RETRY_LEASE_MS);
      const claimed = await this.prisma.notificationLog.updateMany({
        where: {
          id: row.id,
          status: NotificationStatus.FAILED,
          attemptCount: row.attemptCount,
          nextRetryAt: { not: null, lte: now },
        },
        data: { nextRetryAt: leaseUntil },
      });
      if (claimed.count === 0) {
        skippedCount += 1;
        continue;
      }

      const template = await this.buildTemplateFromDb(row.eventType, row.bookingId, row.sourceEventId);
      if (!template) {
        // Record is no longer eligible (e.g. booking recovered from FAILED -> CONFIRMED).
        await this.prisma.notificationLog.update({
          where: { id: row.id },
          data: { nextRetryAt: null },
        });
        skippedCount += 1;
        continue;
      }

      retriedCount += 1;
      const result = await this.notificationsService.sendTemplate({
        userId: row.userId ?? undefined,
        bookingId: row.bookingId,
        recipient: row.recipient,
        sourceEventId: row.sourceEventId,
        template,
      });

      if (result.outcome === 'sent') {
        sentCount += 1;
      } else if (result.outcome === 'skipped_duplicate') {
        skippedCount += 1;
      }
    }

    if (candidates.length > 0) {
      this.logger.log(
        JSON.stringify({
          event: 'notification_retry_sweep_complete',
          scannedCount: candidates.length,
          retriedCount,
          sentCount,
          skippedCount,
        }),
      );
    }

    return {
      scannedCount: candidates.length,
      retriedCount,
      sentCount,
      skippedCount,
    };
  }

  private async buildTemplateFromDb(
    eventType: string,
    bookingId: string,
    sourceEventId: string,
  ): Promise<RenderedEmailTemplate | null> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        payment: { include: { refunds: true } },
        service: { select: { imageUrl: true } },
        customer: { select: { id: true, email: true, firstName: true } },
        business: {
          select: {
            name: true,
            addressLine1: true,
            city: true,
            state: true,
            postalCode: true,
            owner: { select: { id: true, email: true, firstName: true } },
          },
        },
      },
    });

    if (!booking) {
      return null;
    }

    const appt = formatLocalDisplayTime(booking.startAt, booking.timezone);
    const total = this.pricingService.formatUsdCents(booking.totalCents);
    const bookingDetailsUrl = this.notificationsService.buildBookingDetailsUrl(booking.id);
    const baseCustomerCtx: BookingEmailContext = {
      recipientName: booking.customer.firstName,
      businessName: booking.business.name,
      businessLocation: formatBusinessLocation(booking.business),
      serviceName: booking.serviceNameSnapshot,
      durationLabel: formatDurationLabel(booking.serviceDurationMinutesSnapshot),
      serviceImageUrl: booking.service?.imageUrl ?? undefined,
      bookingNumber: booking.bookingNumber,
      appointmentLocalTime: appt,
      totalFormatted: total,
      currency: booking.currency,
      bookingDetailsUrl,
    };
    const baseOwnerCtx: BookingEmailContext = {
      recipientName: booking.business.owner.firstName,
      businessName: booking.business.name,
      serviceName: booking.serviceNameSnapshot,
      bookingNumber: booking.bookingNumber,
      appointmentLocalTime: appt,
      totalFormatted: total,
    };

    const brand = this.notificationsService.getBrandOptions();
    switch (eventType) {
      case 'BOOKING_CONFIRMED_CUSTOMER': {
        if (
          !booking.payment?.paidAt ||
          booking.payment.anomalyFlag ||
          booking.status === BookingStatus.PENDING_PAYMENT ||
          booking.status === BookingStatus.EXPIRED
        ) {
          return null;
        }
        return buildBookingConfirmedCustomerEmail(
          {
            ...baseCustomerCtx,
            paymentStatusLabel: 'Paid',
            transactionReference:
              booking.payment.stripePaymentIntentId ??
              booking.payment.stripeCheckoutSessionId ??
              undefined,
            paymentDate: formatLocalDisplayTime(booking.payment.paidAt, booking.timezone),
          },
          brand,
        );
      }
      case 'BOOKING_CONFIRMED_OWNER': {
        if (
          !booking.payment?.paidAt ||
          booking.payment.anomalyFlag ||
          booking.status === BookingStatus.PENDING_PAYMENT ||
          booking.status === BookingStatus.EXPIRED
        ) {
          return null;
        }
        return buildBookingConfirmedOwnerEmail(baseOwnerCtx, brand);
      }
      case 'PAYMENT_FAILED': {
        if (booking.payment?.status !== PaymentStatus.FAILED) {
          return null;
        }
        return buildPaymentFailedEmail(
          {
            ...baseCustomerCtx,
            retryUrl: bookingDetailsUrl,
          },
          brand,
        );
      }
      case 'BOOKING_EXPIRED': {
        if (booking.status !== BookingStatus.EXPIRED) {
          return null;
        }
        return buildBookingExpiredEmail(baseCustomerCtx, brand);
      }
      case 'BOOKING_CANCELLED_CUSTOMER': {
        if (
          booking.status !== BookingStatus.CANCELLED_BY_CUSTOMER &&
          booking.status !== BookingStatus.CANCELLED_BY_BUSINESS
        ) {
          return null;
        }
        const cancelRefund = booking.payment?.refunds[0];
        return buildBookingCancelledCustomerEmail(
          {
            ...baseCustomerCtx,
            refundFormatted: cancelRefund
              ? this.pricingService.formatUsdCents(cancelRefund.amountCents)
              : undefined,
            reason: booking.cancellationReason ?? undefined,
          },
          brand,
        );
      }
      case 'BOOKING_CANCELLED_OWNER': {
        if (
          booking.status !== BookingStatus.CANCELLED_BY_CUSTOMER &&
          booking.status !== BookingStatus.CANCELLED_BY_BUSINESS
        ) {
          return null;
        }
        return buildBookingCancelledOwnerEmail(
          {
            ...baseOwnerCtx,
            reason: booking.cancellationReason ?? undefined,
          },
          brand,
        );
      }
      case 'LATE_PAYMENT_REFUND': {
        const refundId = extractRefundIdFromSourceEventId(sourceEventId);
        const refund = booking.payment?.refunds.find((r) => r.id === refundId);
        if (!refund) {
          return null;
        }
        const refundFormatted = this.pricingService.formatUsdCents(refund.amountCents);
        return buildLatePaymentRefundEmail(
          {
            ...baseCustomerCtx,
            refundFormatted,
            currency: refund.currency,
            refundQueuedForRetry: !refund.stripeRefundId,
          },
          brand,
        );
      }
      case 'REFUND_PROCESSED': {
        const refundId = extractRefundIdFromSourceEventId(sourceEventId);
        const refund = booking.payment?.refunds.find((r) => r.id === refundId);
        if (!refund || refund.status !== RefundStatus.SUCCEEDED || !booking.payment) {
          return null;
        }
        const refundFormatted = this.pricingService.formatUsdCents(refund.amountCents);
        return buildRefundProcessedEmail(
          {
            ...baseCustomerCtx,
            refundFormatted,
            currency: refund.currency,
            refundStatusLabel:
              booking.payment.refundedAmountCents >= booking.payment.amountCents
                ? 'Refunded'
                : 'Partially Refunded',
            refundReference: refund.stripeRefundId ?? refund.id,
            reason: mapRefundReasonLabel(refund.reason),
          },
          brand,
        );
      }
      default:
        return null;
    }
  }
}
