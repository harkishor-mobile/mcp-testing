import { Injectable, Logger, Optional } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { BookingStatus, PaymentStatus, RefundStatus } from '@prisma/client';
import { formatLocalDisplayTime } from '../../common/utils/timezone.util';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PushNotificationsService } from '../notifications/push-notifications.service';
import {
  buildRefundProcessedSourceEventId,
  mapRefundReasonLabel,
} from './payment-email-context.util';
import { PaymentsWebhookService } from './payments-webhook.service';
import { PricingService } from './pricing.service';
import { StripeService } from './stripe.service';

const HOLD_GRACE_MS = 5 * 60_000;
const AUTO_COMPLETE_DELAY_MS = 48 * 3_600_000;
const REFUND_RETRY_MIN_AGE_MS = 2 * 60_000;
const REFUND_MAX_ATTEMPTS = 5;
const STRIPE_IDEMPOTENCY_TTL_SAFETY_MS = 20 * 3_600_000;

/**
 * Idempotent booking & payment cleanup jobs (ADR-09, ADR-14, ADR-15, NEW-5).
 * Safe to invoke repeatedly or directly from tests.
 */
@Injectable()
export class PaymentsCleanupService {
  private readonly logger = new Logger(PaymentsCleanupService.name);
  private readonly activeJobs = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly stripeService: StripeService,
    private readonly pricingService: PricingService,
    private readonly notificationsService: NotificationsService,
    @Optional() private readonly pushNotifications?: PushNotificationsService,
    @Optional() private readonly webhookService?: PaymentsWebhookService,
  ) {}

  @Cron('*/5 * * * *', { timeZone: 'America/Chicago' })
  async expireStaleHolds(): Promise<{ expiredCount: number; skippedPaidCount: number }> {
    if (this.activeJobs.has('expireStaleHolds')) {
      return { expiredCount: 0, skippedPaidCount: 0 };
    }
    this.activeJobs.add('expireStaleHolds');
    try {
      return await this.runExpireStaleHolds();
    } finally {
      this.activeJobs.delete('expireStaleHolds');
    }
  }

  private async runExpireStaleHolds(): Promise<{ expiredCount: number; skippedPaidCount: number }> {
    const cutoff = new Date(Date.now() - HOLD_GRACE_MS);

    const candidates = await this.prisma.booking.findMany({
      where: {
        status: BookingStatus.PENDING_PAYMENT,
        expiresAt: { lt: cutoff },
      },
      include: {
        payment: true,
        customer: { select: { id: true, email: true, firstName: true } },
        business: { select: { name: true } },
      },
      take: 50,
      orderBy: { expiresAt: 'asc' },
    });

    let expiredCount = 0;
    let skippedPaidCount = 0;

    for (const booking of candidates) {
      const sessionId = booking.payment?.stripeCheckoutSessionId;
      if (sessionId) {
        try {
          const session = await this.stripeService.retrieveCheckoutSession(sessionId);
          if (session.payment_status === 'paid') {
            // Paid, but the webhook never arrived: confirm it through the webhook's own logic.
            await this.webhookService?.reconcileCheckoutSession(sessionId);
            skippedPaidCount += 1;
            continue;
          }
          if (session.status === 'open') {
            const expireRes = await this.stripeService.expireCheckoutSession(sessionId);
            if (expireRes.outcome === 'already_completed') {
              skippedPaidCount += 1;
              continue;
            }
          }
        } catch (error) {
          this.logger.warn(
            JSON.stringify({
              event: 'orphan_hold_stripe_check_failed',
              bookingId: booking.id,
              error: this.stripeService.sanitizeErrorMessage(error),
            }),
          );
          continue;
        }
      }

      const updated = await this.prisma.$transaction(async (tx) => {
        const bookingRes = await tx.booking.updateMany({
          where: {
            id: booking.id,
            status: BookingStatus.PENDING_PAYMENT,
          },
          data: { status: BookingStatus.EXPIRED },
        });
        if (bookingRes.count === 0) {
          return false;
        }
        await tx.payment.updateMany({
          where: {
            bookingId: booking.id,
            status: { in: [PaymentStatus.PENDING, PaymentStatus.FAILED] },
          },
          data: { status: PaymentStatus.EXPIRED },
        });
        return true;
      });

      if (updated) {
        expiredCount += 1;
        await this.notificationsService.sendBookingExpired({
          bookingId: booking.id,
          userId: booking.customer.id,
          email: booking.customer.email,
          sourceEventId: `booking:${booking.id}:expired`,
          context: {
            recipientName: booking.customer.firstName,
            businessName: booking.business.name,
            serviceName: booking.serviceNameSnapshot,
            bookingNumber: booking.bookingNumber,
            appointmentLocalTime: formatLocalDisplayTime(booking.startAt, booking.timezone),
            totalFormatted: this.pricingService.formatUsdCents(booking.totalCents),
          },
        });
      }
    }

    return { expiredCount, skippedPaidCount };
  }

  @Cron('*/15 * * * *', { timeZone: 'America/Chicago' })
  async autoCompleteBookings(): Promise<{ completedCount: number }> {
    const cutoff = new Date(Date.now() - AUTO_COMPLETE_DELAY_MS);
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const lockRows = await tx.$queryRaw<Array<{ locked: boolean }>>`
        SELECT pg_try_advisory_xact_lock(hashtextextended('nearkart:job:auto-complete-bookings', 0)) AS locked
      `;
      if (!lockRows[0]?.locked) {
        return { completedCount: 0 };
      }
      const res = await tx.booking.updateMany({
        where: {
          status: BookingStatus.CONFIRMED,
          endAt: { lte: cutoff },
        },
        data: {
          status: BookingStatus.COMPLETED,
          completedAt: now,
          autoCompleted: true,
        },
      });
      return { completedCount: res.count };
    });
  }

  @Cron('*/15 * * * *', { timeZone: 'America/Chicago' })
  async retryPendingRefunds(): Promise<{ retriedCount: number; reconciledCount: number }> {
    if (this.activeJobs.has('retryPendingRefunds')) {
      return { retriedCount: 0, reconciledCount: 0 };
    }
    this.activeJobs.add('retryPendingRefunds');
    try {
      return await this.runRetryPendingRefunds();
    } finally {
      this.activeJobs.delete('retryPendingRefunds');
    }
  }

  private async runRetryPendingRefunds(): Promise<{ retriedCount: number; reconciledCount: number }> {
    const now = Date.now();
    const minUpdatedAt = new Date(now - REFUND_RETRY_MIN_AGE_MS);

    const pending = await this.prisma.refund.findMany({
      where: {
        status: RefundStatus.PENDING,
        stripeRefundId: null,
        attemptCount: { lt: REFUND_MAX_ATTEMPTS },
        updatedAt: { lt: minUpdatedAt },
      },
      include: {
        payment: {
          include: {
            booking: {
              include: {
                customer: { select: { id: true, email: true, firstName: true } },
                business: { select: { name: true } },
              },
            },
          },
        },
      },
      take: 25,
      orderBy: { createdAt: 'asc' },
    });

    let retriedCount = 0;
    let reconciledCount = 0;

    for (const refund of pending) {
      const pi = refund.payment.stripePaymentIntentId;
      if (!pi) {
        continue;
      }

      // Past 20h, Stripe's 24h idempotency-key window may expire — check Stripe refunds list first.
      if (now - refund.createdAt.getTime() >= STRIPE_IDEMPOTENCY_TTL_SAFETY_MS) {
        try {
          const existingList = await this.stripeService.listRefundsForPaymentIntent(pi);
          const match = existingList.find((r) => r.metadata?.refundId === refund.id);
          if (match) {
            await this.prisma.refund.update({
              where: { id: refund.id },
              data: {
                stripeRefundId: match.id,
                ...(match.status === 'succeeded'
                  ? { status: RefundStatus.SUCCEEDED, succeededAt: new Date() }
                  : {}),
              },
            });
            if (match.status === 'succeeded' && refund.payment.booking) {
              const booking = refund.payment.booking;
              const refundFormatted = this.pricingService.formatUsdCents(refund.amountCents);
              await this.notificationsService.sendRefundProcessed({
                bookingId: booking.id,
                userId: booking.customer.id,
                email: booking.customer.email,
                sourceEventId: buildRefundProcessedSourceEventId(refund.id),
                context: {
                  recipientName: booking.customer.firstName,
                  businessName: booking.business.name,
                  serviceName: booking.serviceNameSnapshot,
                  bookingNumber: booking.bookingNumber,
                  appointmentLocalTime: formatLocalDisplayTime(booking.startAt, booking.timezone),
                  totalFormatted: refundFormatted,
                  refundFormatted,
                  currency: refund.currency,
                  refundStatusLabel:
                    refund.amountCents >= refund.payment.amountCents
                      ? 'Refunded'
                      : 'Partially Refunded',
                  refundReference: match.id,
                  reason: mapRefundReasonLabel(refund.reason),
                },
              });
              await this.pushNotifications?.sendPushToUser({
                userId: booking.customer.id,
                bookingId: booking.id,
                eventType: 'PUSH_REFUND_PROCESSED',
                sourceEventId: buildRefundProcessedSourceEventId(refund.id),
                title: 'Refund Processed',
                body: `Your ${refundFormatted} refund for ${booking.bookingNumber} has been processed.`,
                path: `/dashboard/bookings/${encodeURIComponent(booking.id)}`,
                data: { bookingNumber: booking.bookingNumber },
              });
            }
            reconciledCount += 1;
            continue;
          }
        } catch (error) {
          this.logger.warn(
            JSON.stringify({
              event: 'refund_retry_reconcile_list_failed',
              refundId: refund.id,
              error: this.stripeService.sanitizeErrorMessage(error),
            }),
          );
          continue;
        }
      }

      try {
        const created = await this.stripeService.createRefund({
          paymentIntentId: pi,
          amountCents: refund.amountCents,
          refundId: refund.id,
          bookingId: refund.payment.bookingId,
          reason: refund.reason,
          idempotencyKey: refund.idempotencyKey,
        });
        await this.prisma.refund.update({
          where: { id: refund.id },
          data: {
            stripeRefundId: created.refundId,
            attemptCount: { increment: 1 },
            errorMessage: null,
          },
        });
        retriedCount += 1;
      } catch (error) {
        await this.prisma.refund.update({
          where: { id: refund.id },
          data: {
            attemptCount: { increment: 1 },
            errorMessage: this.stripeService.sanitizeErrorMessage(error),
          },
        });
      }
    }

    return { retriedCount, reconciledCount };
  }

  /**
   * Sends deduplicated upcoming-appointment push reminders ~2 hours prior to startAt (NK-17).
   */
  @Cron('*/15 * * * *', { timeZone: 'America/Chicago' })
  async sendUpcomingBookingReminders(): Promise<{ remindedCount: number }> {
    if (!this.pushNotifications || this.activeJobs.has('sendUpcomingBookingReminders')) {
      return { remindedCount: 0 };
    }
    this.activeJobs.add('sendUpcomingBookingReminders');
    try {
      const nowMs = Date.now();
      const windowStart = new Date(nowMs + 10 * 60_000);
      const windowEnd = new Date(nowMs + 2 * 3_600_000);

      const upcoming = await this.prisma.booking.findMany({
        where: {
          status: BookingStatus.CONFIRMED,
          startAt: { gte: windowStart, lte: windowEnd },
        },
        include: {
          customer: { select: { id: true } },
          business: { select: { name: true, ownerId: true } },
        },
        take: 50,
        orderBy: { startAt: 'asc' },
      });

      let remindedCount = 0;
      for (const booking of upcoming) {
        const appt = formatLocalDisplayTime(booking.startAt, booking.timezone);
        const sourceEventId = `booking:${booking.id}:reminder:2h`;
        const custRes = await this.pushNotifications.sendPushToUser({
          userId: booking.customer.id,
          bookingId: booking.id,
          eventType: 'PUSH_BOOKING_REMINDER_CUSTOMER',
          sourceEventId,
          title: 'Upcoming Appointment Reminder',
          body: `${booking.serviceNameSnapshot} at ${booking.business.name} starts ${appt}.`,
          path: `/dashboard/bookings/${encodeURIComponent(booking.id)}`,
          data: { bookingNumber: booking.bookingNumber },
        });
        await this.pushNotifications.sendPushToUser({
          userId: booking.business.ownerId,
          bookingId: booking.id,
          eventType: 'PUSH_BOOKING_REMINDER_OWNER',
          sourceEventId,
          title: 'Upcoming Appointment Soon',
          body: `${booking.serviceNameSnapshot} (${booking.bookingNumber}) starts ${appt}.`,
          path: '/owner/bookings',
          data: { bookingNumber: booking.bookingNumber },
        });
        if (custRes.outcome === 'sent') {
          remindedCount += 1;
        }
      }
      return { remindedCount };
    } finally {
      this.activeJobs.delete('sendUpcomingBookingReminders');
    }
  }
}
