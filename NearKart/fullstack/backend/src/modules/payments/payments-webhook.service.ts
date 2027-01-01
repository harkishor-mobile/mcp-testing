import {
  Injectable,
  InternalServerErrorException,
  Logger,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  BookingStatus,
  PaymentStatus,
  Prisma,
  RefundReason,
  RefundStatus,
  WebhookProcessingStatus,
} from '@prisma/client';
import type Stripe from 'stripe';
import { formatLocalDisplayTime } from '../../common/utils/timezone.util';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PushNotificationsService } from '../notifications/push-notifications.service';
import {
  buildLateRefundInitiatedSourceEventId,
  buildPaymentFailedSourceEventId,
  buildPaymentSucceededSourceEventId,
  buildRefundProcessedSourceEventId,
  formatBusinessLocation,
  formatDurationLabel,
  mapRefundReasonLabel,
  sanitizeRefundFailureCode,
} from './payment-email-context.util';
import { PricingService } from './pricing.service';
import { StripeService } from './stripe.service';

export interface WebhookProcessResult {
  received: true;
  eventId: string;
  eventType: string;
  outcome: 'processed' | 'ignored' | 'duplicate';
}

interface PostCommitLateRefund {
  refundId: string;
  paymentId: string;
  bookingId: string;
  bookingNumber: string;
  businessName: string;
  serviceName: string;
  startAt: Date;
  timezone: string;
  customerId: string;
  customerEmail: string;
  customerFirstName: string;
  paymentIntentId: string;
  amountCents: number;
  idempotencyKey: string;
  sourceEventId: string;
}

type PostCommitAction =
  | {
      kind: 'BOOKING_CONFIRMED';
      bookingId: string;
      sourceEventId: string;
      bookingNumber: string;
      businessName: string;
      businessLocation: string;
      serviceName: string;
      durationMinutes: number;
      serviceImageUrl?: string;
      startAt: Date;
      timezone: string;
      totalCents: number;
      currency: string;
      transactionReference: string;
      paidAt: Date;
      customerId: string;
      customerEmail: string;
      customerFirstName: string;
      ownerId: string;
      ownerEmail: string;
      ownerFirstName: string;
    }
  | {
      kind: 'BOOKING_EXPIRED';
      bookingId: string;
      sourceEventId: string;
      bookingNumber: string;
      businessName: string;
      serviceName: string;
      startAt: Date;
      timezone: string;
      totalCents: number;
      customerId: string;
      customerEmail: string;
      customerFirstName: string;
    }
  | {
      kind: 'PAYMENT_FAILED';
      bookingId: string;
      sourceEventId: string;
      bookingNumber: string;
      businessName: string;
      serviceName: string;
      startAt: Date;
      timezone: string;
      totalCents: number;
      customerId: string;
      customerEmail: string;
      customerFirstName: string;
    }
  | {
      kind: 'REFUND_PROCESSED';
      bookingId: string;
      sourceEventId: string;
      bookingNumber: string;
      businessName: string;
      serviceName: string;
      startAt: Date;
      timezone: string;
      refundAmountCents: number;
      currency: string;
      refundStatusLabel: string;
      refundReference: string;
      reasonLabel: string;
      customerId: string;
      customerEmail: string;
      customerFirstName: string;
    }
  | {
      kind: 'LATE_PAYMENT_REFUND';
      payload: PostCommitLateRefund;
    };

const STALE_RECEIVED_MS = 2 * 60_000;
/** The result page polls every 2.5s; Stripe is asked about one session at most this often. */
const RECONCILE_INTERVAL_MS = 4_000;
const RECONCILE_TRACK_LIMIT = 1_000;

function isPrismaUniqueError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

/**
 * Two-step idempotent Stripe webhook processor (SYSTEM_DESIGN.md §11, ADR-10, ADR-15, HIGH-1, NEW-5, NEW-8).
 * - Step 1 claims StripeWebhookEvent row OUTSIDE the domain transaction.
 * - Step 2 executes domain mutations atomically with 64-bit advisory lock and marks PROCESSED/IGNORED.
 * - Post-commit emails and late-payment Stripe refund calls run OUTSIDE the DB transaction.
 * - On domain failure, records FAILED status outside the rolled-back tx and returns 500 for retry.
 */
@Injectable()
export class PaymentsWebhookService {
  private readonly logger = new Logger(PaymentsWebhookService.name);
  private readonly reconcileRuns = new Map<string, { at: number; run: Promise<boolean> }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly stripeService: StripeService,
    private readonly pricingService: PricingService,
    private readonly notificationsService: NotificationsService,
    @Optional() private readonly pushNotifications?: PushNotificationsService,
  ) {}

  async handleVerifiedEvent(event: Stripe.Event): Promise<WebhookProcessResult> {
    if (event.livemode || this.stripeService.isLiveMode()) {
      throw new ServiceUnavailableException(
        'Live Stripe webhooks are blocked until production payment authorization is complete.',
      );
    }

    const claim = await this.claimEvent(event);
    if (claim === 'duplicate') {
      return {
        received: true,
        eventId: event.id,
        eventType: event.type,
        outcome: 'duplicate',
      };
    }

    const postCommitActions: PostCommitAction[] = [];

    try {
      const status = await this.prisma.$transaction(async (tx) => {
        const resultStatus = await this.dispatchEvent(tx, event, postCommitActions);

        await tx.stripeWebhookEvent.update({
          where: { stripeEventId: event.id },
          data: {
            processingStatus: resultStatus,
            processedAt: new Date(),
            errorMessage: null,
          },
        });

        return resultStatus;
      });

      // Execute non-transactional side effects strictly AFTER commit.
      await this.runPostCommitActions(postCommitActions);

      return {
        received: true,
        eventId: event.id,
        eventType: event.type,
        outcome: status === WebhookProcessingStatus.IGNORED ? 'ignored' : 'processed',
      };
    } catch (error) {
      const sanitized = this.stripeService.sanitizeErrorMessage(error);
      this.logger.warn(
        JSON.stringify({
          event: 'stripe_webhook_processing_failed',
          stripeEventId: event.id,
          eventType: event.type,
          error: sanitized,
        }),
      );

      // Persist FAILED outside the rolled-back domain transaction so Stripe retries cleanly.
      try {
        await this.prisma.stripeWebhookEvent.update({
          where: { stripeEventId: event.id },
          data: {
            processingStatus: WebhookProcessingStatus.FAILED,
            errorMessage: sanitized,
          },
        });
      } catch {
        this.logger.error(
          JSON.stringify({
            event: 'stripe_webhook_mark_failed_error',
            stripeEventId: event.id,
          }),
        );
      }

      if (error instanceof ServiceUnavailableException) {
        throw error;
      }
      throw new InternalServerErrorException('Failed to process Stripe webhook event.');
    }
  }

  /**
   * Confirms a paid booking when its webhook is late or never arrives (ADR-10).
   * The proof is the Checkout Session read from Stripe with the secret key, never the browser.
   * It runs the same checks, lock and emails as the webhook, and the booking row is re-read under
   * that lock, so whichever comes second does nothing.
   * Returns true when Stripe reports the session as paid. Never throws: a read must still work
   * while Stripe is unreachable.
   */
  async reconcileCheckoutSession(sessionId: string): Promise<boolean> {
    const now = Date.now();
    const recent = this.reconcileRuns.get(sessionId);
    if (recent && now - recent.at < RECONCILE_INTERVAL_MS) {
      return recent.run;
    }
    if (this.reconcileRuns.size >= RECONCILE_TRACK_LIMIT) {
      this.reconcileRuns.clear();
    }
    const run = this.runReconcile(sessionId);
    this.reconcileRuns.set(sessionId, { at: now, run });
    return run;
  }

  private async runReconcile(sessionId: string): Promise<boolean> {
    if (this.stripeService.isLiveMode()) {
      return false;
    }
    try {
      const session = await this.stripeService.retrieveCheckoutSession(sessionId);
      if (session.livemode || session.payment_status !== 'paid') {
        return false;
      }
      const postCommitActions: PostCommitAction[] = [];
      await this.prisma.$transaction((tx) =>
        this.processCheckoutPaid(tx, `reconcile:${session.id}`, session, postCommitActions),
      );
      if (postCommitActions.length > 0) {
        this.logger.log(
          JSON.stringify({ event: 'stripe_payment_reconciled_without_webhook', sessionId }),
        );
        // Emails are logged and retried on their own; a slow mail server must not delay the reader.
        void this.runPostCommitActions(postCommitActions).catch((error: unknown) => {
          this.logger.warn(
            JSON.stringify({
              event: 'stripe_reconcile_post_commit_failed',
              sessionId,
              error: this.stripeService.sanitizeErrorMessage(error),
            }),
          );
        });
      }
      return true;
    } catch (error) {
      this.logger.warn(
        JSON.stringify({
          event: 'stripe_reconcile_failed',
          sessionId,
          error: this.stripeService.sanitizeErrorMessage(error),
        }),
      );
      return false;
    }
  }

  private async claimEvent(event: Stripe.Event): Promise<'claimed' | 'duplicate'> {
    try {
      await this.prisma.stripeWebhookEvent.create({
        data: {
          stripeEventId: event.id,
          eventType: event.type,
          apiVersion: event.api_version ?? null,
          payload: event as unknown as Prisma.InputJsonValue,
          processingStatus: WebhookProcessingStatus.RECEIVED,
        },
      });
      return 'claimed';
    } catch (error) {
      if (!isPrismaUniqueError(error)) {
        throw error;
      }
    }

    const existing = await this.prisma.stripeWebhookEvent.findUnique({
      where: { stripeEventId: event.id },
      select: {
        processingStatus: true,
        updatedAt: true,
      },
    });

    if (!existing) {
      return 'claimed';
    }

    if (
      existing.processingStatus === WebhookProcessingStatus.PROCESSED ||
      existing.processingStatus === WebhookProcessingStatus.IGNORED
    ) {
      return 'duplicate';
    }

    const staleBefore = new Date(Date.now() - STALE_RECEIVED_MS);
    if (
      existing.processingStatus === WebhookProcessingStatus.RECEIVED &&
      existing.updatedAt > staleBefore
    ) {
      throw new ServiceUnavailableException('Webhook event is currently being processed.');
    }

    const claimed = await this.prisma.stripeWebhookEvent.updateMany({
      where: {
        stripeEventId: event.id,
        OR: [
          { processingStatus: WebhookProcessingStatus.FAILED },
          {
            processingStatus: WebhookProcessingStatus.RECEIVED,
            updatedAt: { lte: staleBefore },
          },
        ],
      },
      data: {
        processingStatus: WebhookProcessingStatus.RECEIVED,
        retryCount: { increment: 1 },
        errorMessage: null,
      },
    });

    if (claimed.count === 0) {
      throw new ServiceUnavailableException('Webhook event is currently being processed.');
    }
    return 'claimed';
  }

  private async dispatchEvent(
    tx: Prisma.TransactionClient,
    event: Stripe.Event,
    postCommitActions: PostCommitAction[],
  ): Promise<WebhookProcessingStatus> {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        const session = event.data.object as Stripe.Checkout.Session;
        return this.processCheckoutPaid(tx, event.id, session, postCommitActions);
      }

      case 'checkout.session.async_payment_failed': {
        const session = event.data.object as Stripe.Checkout.Session;
        return this.processPaymentFailedFromSession(tx, session, postCommitActions);
      }

      case 'checkout.session.expired': {
        const session = event.data.object as Stripe.Checkout.Session;
        return this.processCheckoutExpired(tx, session, postCommitActions);
      }

      case 'payment_intent.succeeded': {
        // Confirmation happens strictly via checkout.session.completed / async_payment_succeeded.
        return WebhookProcessingStatus.IGNORED;
      }

      case 'payment_intent.payment_failed': {
        const intent = event.data.object as Stripe.PaymentIntent;
        return this.processPaymentIntentFailed(tx, intent, postCommitActions);
      }

      case 'charge.refunded': {
        const charge = event.data.object as Stripe.Charge;
        return this.processChargeRefunded(tx, charge, postCommitActions);
      }

      case 'refund.updated':
      case 'refund.failed': {
        const refundObj = event.data.object as Stripe.Refund;
        return this.processRefundEvent(tx, refundObj, postCommitActions);
      }

      default:
        return WebhookProcessingStatus.IGNORED;
    }
  }

  private async processCheckoutPaid(
    tx: Prisma.TransactionClient,
    eventId: string,
    session: Stripe.Checkout.Session,
    postCommitActions: PostCommitAction[],
  ): Promise<WebhookProcessingStatus> {
    if (session.payment_status !== 'paid') {
      return WebhookProcessingStatus.IGNORED;
    }

    const payment = await this.findPaymentForSession(tx, session);
    if (!payment) {
      this.logger.warn(
        JSON.stringify({
          event: 'stripe_webhook_payment_not_found',
          stripeEventId: eventId,
          sessionId: session.id,
        }),
      );
      return WebhookProcessingStatus.IGNORED;
    }

    const { booking } = payment;

    // Verify exact integer-cent amount and currency before confirming.
    const amountMismatch =
      session.amount_total !== payment.amountCents ||
      payment.amountCents !== booking.totalCents;
    const currencyMismatch =
      !session.currency ||
      session.currency.toLowerCase() !== payment.currency.toLowerCase();

    if (amountMismatch || currencyMismatch) {
      // Persist anomaly flag OUTSIDE this transaction so it survives the error rollback.
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: { anomalyFlag: true },
      });
      this.logger.error(
        JSON.stringify({
          event: 'stripe_payment_amount_or_currency_mismatch',
          stripeEventId: eventId,
          bookingId: booking.id,
          expectedCents: payment.amountCents,
          receivedCents: session.amount_total,
        }),
      );
      throw new Error('stripe_amount_currency_mismatch');
    }

    // Serialize against concurrent booking/cancel operations for the same business.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${booking.businessId}::text, 0))`;

    const freshBooking = await tx.booking.findUnique({
      where: { id: booking.id },
      include: {
        payment: true,
        service: { select: { imageUrl: true } },
        customer: { select: { id: true, email: true, firstName: true } },
        business: {
          select: {
            id: true,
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

    if (!freshBooking || !freshBooking.payment) {
      return WebhookProcessingStatus.IGNORED;
    }

    const paymentIntentId =
      typeof session.payment_intent === 'string'
        ? session.payment_intent
        : session.payment_intent?.id ?? freshBooking.payment.stripePaymentIntentId;

    if (freshBooking.status === BookingStatus.CONFIRMED) {
      // Safe idempotent no-op.
      return WebhookProcessingStatus.PROCESSED;
    }

    const now = new Date();

    if (freshBooking.status === BookingStatus.PENDING_PAYMENT) {
      await tx.payment.update({
        where: { id: freshBooking.payment.id },
        data: {
          status: PaymentStatus.SUCCEEDED,
          stripeCheckoutSessionId: session.id,
          stripePaymentIntentId: paymentIntentId ?? null,
          paidAt: now,
          failureReason: null,
        },
      });

      await tx.booking.update({
        where: { id: freshBooking.id },
        data: {
          status: BookingStatus.CONFIRMED,
          expiresAt: null,
        },
      });

      postCommitActions.push({
        kind: 'BOOKING_CONFIRMED',
        bookingId: freshBooking.id,
        sourceEventId: buildPaymentSucceededSourceEventId(freshBooking.payment.id),
        bookingNumber: freshBooking.bookingNumber,
        businessName: freshBooking.business.name,
        businessLocation: formatBusinessLocation(freshBooking.business),
        serviceName: freshBooking.serviceNameSnapshot,
        durationMinutes: freshBooking.serviceDurationMinutesSnapshot,
        serviceImageUrl: freshBooking.service?.imageUrl ?? undefined,
        startAt: freshBooking.startAt,
        timezone: freshBooking.timezone,
        totalCents: freshBooking.totalCents,
        currency: freshBooking.currency,
        transactionReference: paymentIntentId ?? session.id,
        paidAt: now,
        customerId: freshBooking.customer.id,
        customerEmail: freshBooking.customer.email,
        customerFirstName: freshBooking.customer.firstName,
        ownerId: freshBooking.business.owner.id,
        ownerEmail: freshBooking.business.owner.email,
        ownerFirstName: freshBooking.business.owner.firstName,
      });

      return WebhookProcessingStatus.PROCESSED;
    }

    // ADR-10: Late payment after EXPIRED or CANCELLED_BY_CUSTOMER/BUSINESS.
    // NEVER reactivate or confirm the booking; flag anomaly and trigger automatic full refund.
    if (
      freshBooking.status === BookingStatus.EXPIRED ||
      freshBooking.status === BookingStatus.CANCELLED_BY_CUSTOMER ||
      freshBooking.status === BookingStatus.CANCELLED_BY_BUSINESS
    ) {
      await tx.payment.update({
        where: { id: freshBooking.payment.id },
        data: {
          status: PaymentStatus.SUCCEEDED,
          stripeCheckoutSessionId: session.id,
          stripePaymentIntentId: paymentIntentId ?? null,
          paidAt: now,
          anomalyFlag: true,
        },
      });

      const idempotencyKey = `late-refund-${freshBooking.id}`;
      let refundRow = await tx.refund.findUnique({
        where: { idempotencyKey },
      });

      if (!refundRow) {
        refundRow = await tx.refund.create({
          data: {
            paymentId: freshBooking.payment.id,
            idempotencyKey,
            amountCents: freshBooking.payment.amountCents,
            currency: freshBooking.payment.currency,
            reason: RefundReason.LATE_PAYMENT_CONFLICT,
            status: RefundStatus.PENDING,
          },
        });
      }

      this.logger.error(
        JSON.stringify({
          event: 'late_payment_conflict_auto_refund_queued',
          stripeEventId: eventId,
          bookingId: freshBooking.id,
          refundId: refundRow.id,
          bookingStatus: freshBooking.status,
        }),
      );

      if (paymentIntentId && refundRow.status === RefundStatus.PENDING && !refundRow.stripeRefundId) {
        postCommitActions.push({
          kind: 'LATE_PAYMENT_REFUND',
          payload: {
            refundId: refundRow.id,
            paymentId: freshBooking.payment.id,
            bookingId: freshBooking.id,
            bookingNumber: freshBooking.bookingNumber,
            businessName: freshBooking.business.name,
            serviceName: freshBooking.serviceNameSnapshot,
            startAt: freshBooking.startAt,
            timezone: freshBooking.timezone,
            customerId: freshBooking.customer.id,
            customerEmail: freshBooking.customer.email,
            customerFirstName: freshBooking.customer.firstName,
            paymentIntentId,
            amountCents: refundRow.amountCents,
            idempotencyKey,
            sourceEventId: buildLateRefundInitiatedSourceEventId(refundRow.id),
          },
        });
      }

      return WebhookProcessingStatus.PROCESSED;
    }

    return WebhookProcessingStatus.IGNORED;
  }

  private async processCheckoutExpired(
    tx: Prisma.TransactionClient,
    session: Stripe.Checkout.Session,
    postCommitActions: PostCommitAction[],
  ): Promise<WebhookProcessingStatus> {
    const payment = await this.findPaymentForSession(tx, session);
    if (!payment) {
      return WebhookProcessingStatus.IGNORED;
    }

    const updatedBooking = await tx.booking.updateMany({
      where: {
        id: payment.bookingId,
        status: BookingStatus.PENDING_PAYMENT,
      },
      data: {
        status: BookingStatus.EXPIRED,
      },
    });

    if (updatedBooking.count === 0) {
      return WebhookProcessingStatus.IGNORED;
    }

    await tx.payment.updateMany({
      where: {
        id: payment.id,
        status: { in: [PaymentStatus.PENDING, PaymentStatus.FAILED] },
      },
      data: {
        status: PaymentStatus.EXPIRED,
      },
    });

    postCommitActions.push({
      kind: 'BOOKING_EXPIRED',
      bookingId: payment.booking.id,
      sourceEventId: `booking:${payment.booking.id}:expired`,
      bookingNumber: payment.booking.bookingNumber,
      businessName: payment.booking.business.name,
      serviceName: payment.booking.serviceNameSnapshot,
      startAt: payment.booking.startAt,
      timezone: payment.booking.timezone,
      totalCents: payment.booking.totalCents,
      customerId: payment.booking.customer.id,
      customerEmail: payment.booking.customer.email,
      customerFirstName: payment.booking.customer.firstName,
    });

    return WebhookProcessingStatus.PROCESSED;
  }

  private async processPaymentFailedFromSession(
    tx: Prisma.TransactionClient,
    session: Stripe.Checkout.Session,
    postCommitActions: PostCommitAction[],
  ): Promise<WebhookProcessingStatus> {
    const payment = await this.findPaymentForSession(tx, session);
    if (!payment) {
      return WebhookProcessingStatus.IGNORED;
    }

    const attemptRef =
      typeof session.payment_intent === 'string'
        ? session.payment_intent
        : session.payment_intent?.id ?? session.id;

    return this.markPaymentFailedMonotonic(
      tx,
      buildPaymentFailedSourceEventId(payment.id, attemptRef),
      payment,
      'Asynchronous payment failed.',
      postCommitActions,
    );
  }

  private async processPaymentIntentFailed(
    tx: Prisma.TransactionClient,
    intent: Stripe.PaymentIntent,
    postCommitActions: PostCommitAction[],
  ): Promise<WebhookProcessingStatus> {
    const bookingIdFromMeta = intent.metadata?.bookingId;
    const payment = await tx.payment.findFirst({
      where: {
        OR: [
          { stripePaymentIntentId: intent.id },
          ...(bookingIdFromMeta ? [{ bookingId: bookingIdFromMeta }] : []),
        ],
      },
      include: {
        booking: {
          include: {
            customer: { select: { id: true, email: true, firstName: true } },
            business: { select: { name: true } },
          },
        },
      },
    });

    if (!payment) {
      return WebhookProcessingStatus.IGNORED;
    }

    const reason =
      intent.last_payment_error?.message?.slice(0, 300) ??
      intent.last_payment_error?.code ??
      'Payment was declined.';

    return this.markPaymentFailedMonotonic(
      tx,
      buildPaymentFailedSourceEventId(payment.id, intent.id),
      payment,
      reason,
      postCommitActions,
    );
  }

  private async markPaymentFailedMonotonic(
    tx: Prisma.TransactionClient,
    eventId: string,
    payment: {
      id: string;
      status: PaymentStatus;
      booking: {
        id: string;
        bookingNumber: string;
        serviceNameSnapshot: string;
        startAt: Date;
        timezone: string;
        totalCents: number;
        customer: { id: string; email: string; firstName: string };
        business: { name: string };
      };
    },
    reason: string,
    postCommitActions: PostCommitAction[],
  ): Promise<WebhookProcessingStatus> {
    // Monotonicity guard: NEVER overwrite SUCCEEDED / REFUND_* status!
    const updated = await tx.payment.updateMany({
      where: {
        id: payment.id,
        status: { in: [PaymentStatus.PENDING, PaymentStatus.FAILED] },
      },
      data: {
        status: PaymentStatus.FAILED,
        failureReason: reason,
      },
    });

    if (updated.count === 0) {
      return WebhookProcessingStatus.IGNORED;
    }

    postCommitActions.push({
      kind: 'PAYMENT_FAILED',
      bookingId: payment.booking.id,
      sourceEventId: eventId,
      bookingNumber: payment.booking.bookingNumber,
      businessName: payment.booking.business.name,
      serviceName: payment.booking.serviceNameSnapshot,
      startAt: payment.booking.startAt,
      timezone: payment.booking.timezone,
      totalCents: payment.booking.totalCents,
      customerId: payment.booking.customer.id,
      customerEmail: payment.booking.customer.email,
      customerFirstName: payment.booking.customer.firstName,
    });

    return WebhookProcessingStatus.PROCESSED;
  }

  private async processChargeRefunded(
    tx: Prisma.TransactionClient,
    charge: Stripe.Charge,
    postCommitActions: PostCommitAction[],
  ): Promise<WebhookProcessingStatus> {
    const refundsList = charge.refunds?.data ?? [];
    if (refundsList.length === 0) {
      return WebhookProcessingStatus.IGNORED;
    }

    let matchedAny = false;
    for (const stripeRefund of refundsList) {
      const result = await this.reconcileSingleRefund(tx, stripeRefund, charge.id, postCommitActions);
      if (result) {
        matchedAny = true;
      }
    }

    return matchedAny
      ? WebhookProcessingStatus.PROCESSED
      : WebhookProcessingStatus.IGNORED;
  }

  private async processRefundEvent(
    tx: Prisma.TransactionClient,
    stripeRefund: Stripe.Refund,
    postCommitActions: PostCommitAction[],
  ): Promise<WebhookProcessingStatus> {
    const chargeId =
      typeof stripeRefund.charge === 'string'
        ? stripeRefund.charge
        : stripeRefund.charge?.id;
    const matched = await this.reconcileSingleRefund(tx, stripeRefund, chargeId, postCommitActions);
    return matched ? WebhookProcessingStatus.PROCESSED : WebhookProcessingStatus.IGNORED;
  }

  private async reconcileSingleRefund(
    tx: Prisma.TransactionClient,
    stripeRefund: Stripe.Refund,
    chargeId: string | undefined,
    postCommitActions: PostCommitAction[],
  ): Promise<boolean> {
    const metaRefundId = stripeRefund.metadata?.refundId;

    // Match by stripeRefundId first; fallback to metadata.refundId (early webhook race, HIGH-1 / NEW-5).
    const refundRow = await tx.refund.findFirst({
      where: {
        OR: [
          { stripeRefundId: stripeRefund.id },
          ...(metaRefundId ? [{ id: metaRefundId }] : []),
        ],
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
    });

    if (!refundRow) {
      return false;
    }

    const mappedStatus =
      stripeRefund.status === 'succeeded'
        ? RefundStatus.SUCCEEDED
        : stripeRefund.status === 'failed' || stripeRefund.status === 'canceled'
          ? RefundStatus.FAILED
          : RefundStatus.PENDING;

    // Monotonicity guard: never downgrade SUCCEEDED refund back to PENDING/FAILED.
    const nextStatus =
      refundRow.status === RefundStatus.SUCCEEDED ? RefundStatus.SUCCEEDED : mappedStatus;

    const failureCode = sanitizeRefundFailureCode(stripeRefund.failure_reason);

    await tx.refund.update({
      where: { id: refundRow.id },
      data: {
        stripeRefundId: refundRow.stripeRefundId ?? stripeRefund.id,
        status: nextStatus,
        ...(nextStatus === RefundStatus.SUCCEEDED && !refundRow.succeededAt
          ? { succeededAt: new Date() }
          : {}),
        ...(nextStatus === RefundStatus.FAILED
          ? { errorMessage: failureCode }
          : {}),
      },
    });

    // Recompute authoritative refundedAmountCents across all SUCCEEDED refunds for this payment.
    const agg = await tx.refund.aggregate({
      where: {
        paymentId: refundRow.paymentId,
        status: RefundStatus.SUCCEEDED,
      },
      _sum: { amountCents: true },
    });

    const totalRefunded = agg._sum.amountCents ?? 0;
    const paymentStatus =
      totalRefunded >= refundRow.payment.amountCents
        ? PaymentStatus.REFUNDED
        : totalRefunded > 0
          ? PaymentStatus.PARTIALLY_REFUNDED
          : nextStatus === RefundStatus.FAILED
            ? PaymentStatus.SUCCEEDED
            : refundRow.payment.status;

    await tx.payment.update({
      where: { id: refundRow.paymentId },
      data: {
        refundedAmountCents: totalRefunded,
        status: paymentStatus,
        ...(chargeId && !refundRow.payment.stripeChargeId ? { stripeChargeId: chargeId } : {}),
        ...(paymentStatus === PaymentStatus.REFUNDED && !refundRow.payment.refundedAt
          ? { refundedAt: new Date() }
          : {}),
      },
    });

    // Verified refund succeeded: emit customer REFUND_PROCESSED strictly once on transition.
    if (
      refundRow.status !== RefundStatus.SUCCEEDED &&
      nextStatus === RefundStatus.SUCCEEDED &&
      refundRow.payment.booking
    ) {
      const booking = refundRow.payment.booking;
      postCommitActions.push({
        kind: 'REFUND_PROCESSED',
        bookingId: booking.id,
        sourceEventId: buildRefundProcessedSourceEventId(refundRow.id),
        bookingNumber: booking.bookingNumber,
        businessName: booking.business.name,
        serviceName: booking.serviceNameSnapshot,
        startAt: booking.startAt,
        timezone: booking.timezone,
        refundAmountCents: refundRow.amountCents,
        currency: refundRow.currency,
        refundStatusLabel:
          totalRefunded >= refundRow.payment.amountCents ? 'Refunded' : 'Partially Refunded',
        refundReference: refundRow.stripeRefundId ?? stripeRefund.id,
        reasonLabel: mapRefundReasonLabel(refundRow.reason),
        customerId: booking.customer.id,
        customerEmail: booking.customer.email,
        customerFirstName: booking.customer.firstName,
      });
    } else if (
      refundRow.status !== RefundStatus.FAILED &&
      nextStatus === RefundStatus.FAILED
    ) {
      // Structured operational alert ONLY — never email raw Stripe failures to customer or owner.
      this.logger.error(
        JSON.stringify({
          event: 'refund_failed_operational_alert',
          severity: 'HIGH',
          refundId: refundRow.id,
          paymentId: refundRow.paymentId,
          bookingId: refundRow.payment.bookingId,
          bookingNumber: refundRow.payment.booking?.bookingNumber ?? null,
          stripeRefundId: refundRow.stripeRefundId ?? stripeRefund.id,
          amountCents: refundRow.amountCents,
          currency: refundRow.currency,
          reason: refundRow.reason,
          failureCode,
        }),
      );
    }

    return true;
  }

  private async findPaymentForSession(
    tx: Prisma.TransactionClient,
    session: Stripe.Checkout.Session,
  ) {
    const metaBookingId = session.metadata?.bookingId;
    return tx.payment.findFirst({
      where: {
        OR: [
          { stripeCheckoutSessionId: session.id },
          ...(metaBookingId ? [{ bookingId: metaBookingId }] : []),
        ],
      },
      include: {
        booking: {
          include: {
            customer: { select: { id: true, email: true, firstName: true } },
            business: {
              select: {
                id: true,
                name: true,
                owner: { select: { id: true, email: true, firstName: true } },
              },
            },
          },
        },
      },
    });
  }

  private async runPostCommitActions(actions: PostCommitAction[]): Promise<void> {
    for (const action of actions) {
      if (action.kind === 'BOOKING_CONFIRMED') {
        const appt = formatLocalDisplayTime(action.startAt, action.timezone);
        const total = this.pricingService.formatUsdCents(action.totalCents);
        const paidDate = formatLocalDisplayTime(action.paidAt, action.timezone);
        await this.notificationsService.sendBookingConfirmed({
          bookingId: action.bookingId,
          sourceEventId: action.sourceEventId,
          customerUserId: action.customerId,
          customerEmail: action.customerEmail,
          customerContext: {
            recipientName: action.customerFirstName,
            businessName: action.businessName,
            businessLocation: action.businessLocation,
            serviceName: action.serviceName,
            durationLabel: formatDurationLabel(action.durationMinutes),
            serviceImageUrl: action.serviceImageUrl,
            bookingNumber: action.bookingNumber,
            appointmentLocalTime: appt,
            totalFormatted: total,
            currency: action.currency,
            paymentStatusLabel: 'Paid',
            transactionReference: action.transactionReference,
            paymentDate: paidDate,
          },
          ownerUserId: action.ownerId,
          ownerEmail: action.ownerEmail,
          ownerContext: {
            recipientName: action.ownerFirstName,
            businessName: action.businessName,
            serviceName: action.serviceName,
            bookingNumber: action.bookingNumber,
            appointmentLocalTime: appt,
            totalFormatted: total,
          },
        });
        await this.pushNotifications?.sendPushToUser({
          userId: action.customerId,
          bookingId: action.bookingId,
          eventType: 'PUSH_BOOKING_CONFIRMED_CUSTOMER',
          sourceEventId: action.sourceEventId,
          title: 'Booking Confirmed',
          body: `${action.serviceName} at ${action.businessName} (${action.bookingNumber}) is confirmed.`,
          path: `/dashboard/bookings/${encodeURIComponent(action.bookingId)}`,
          data: { bookingNumber: action.bookingNumber },
        });
        await this.pushNotifications?.sendPushToUser({
          userId: action.ownerId,
          bookingId: action.bookingId,
          eventType: 'PUSH_BOOKING_CONFIRMED_OWNER',
          sourceEventId: action.sourceEventId,
          title: 'New Booking Received',
          body: `${action.serviceName} (${action.bookingNumber}) booked for ${appt}.`,
          path: '/owner/bookings',
          data: { bookingNumber: action.bookingNumber },
        });
      } else if (action.kind === 'BOOKING_EXPIRED') {
        await this.notificationsService.sendBookingExpired({
          bookingId: action.bookingId,
          userId: action.customerId,
          email: action.customerEmail,
          sourceEventId: action.sourceEventId,
          context: {
            recipientName: action.customerFirstName,
            businessName: action.businessName,
            serviceName: action.serviceName,
            bookingNumber: action.bookingNumber,
            appointmentLocalTime: formatLocalDisplayTime(action.startAt, action.timezone),
            totalFormatted: this.pricingService.formatUsdCents(action.totalCents),
          },
        });
      } else if (action.kind === 'PAYMENT_FAILED') {
        await this.notificationsService.sendPaymentFailed({
          bookingId: action.bookingId,
          userId: action.customerId,
          email: action.customerEmail,
          sourceEventId: action.sourceEventId,
          context: {
            recipientName: action.customerFirstName,
            businessName: action.businessName,
            serviceName: action.serviceName,
            bookingNumber: action.bookingNumber,
            appointmentLocalTime: formatLocalDisplayTime(action.startAt, action.timezone),
            totalFormatted: this.pricingService.formatUsdCents(action.totalCents),
          },
        });
        await this.pushNotifications?.sendPushToUser({
          userId: action.customerId,
          bookingId: action.bookingId,
          eventType: 'PUSH_PAYMENT_FAILED',
          sourceEventId: action.sourceEventId,
          title: 'Payment Unsuccessful',
          body: `Payment for ${action.serviceName} (${action.bookingNumber}) could not be completed.`,
          path: `/dashboard/bookings/${encodeURIComponent(action.bookingId)}`,
          data: { bookingNumber: action.bookingNumber },
        });
      } else if (action.kind === 'REFUND_PROCESSED') {
        const refundFormatted = this.pricingService.formatUsdCents(action.refundAmountCents);
        await this.notificationsService.sendRefundProcessed({
          bookingId: action.bookingId,
          userId: action.customerId,
          email: action.customerEmail,
          sourceEventId: action.sourceEventId,
          context: {
            recipientName: action.customerFirstName,
            businessName: action.businessName,
            serviceName: action.serviceName,
            bookingNumber: action.bookingNumber,
            appointmentLocalTime: formatLocalDisplayTime(action.startAt, action.timezone),
            totalFormatted: refundFormatted,
            refundFormatted,
            currency: action.currency,
            refundStatusLabel: action.refundStatusLabel,
            refundReference: action.refundReference,
            reason: action.reasonLabel,
          },
        });
        await this.pushNotifications?.sendPushToUser({
          userId: action.customerId,
          bookingId: action.bookingId,
          eventType: 'PUSH_REFUND_PROCESSED',
          sourceEventId: action.sourceEventId,
          title: 'Refund Processed',
          body: `Your ${refundFormatted} refund for ${action.bookingNumber} has been processed.`,
          path: `/dashboard/bookings/${encodeURIComponent(action.bookingId)}`,
          data: { bookingNumber: action.bookingNumber },
        });
      } else if (action.kind === 'LATE_PAYMENT_REFUND') {
        await this.executeLatePaymentRefund(action.payload);
      }
    }
  }

  private async executeLatePaymentRefund(payload: PostCommitLateRefund): Promise<void> {
    let refundQueuedForRetry = false;
    try {
      const created = await this.stripeService.createRefund({
        paymentIntentId: payload.paymentIntentId,
        amountCents: payload.amountCents,
        refundId: payload.refundId,
        bookingId: payload.bookingId,
        reason: RefundReason.LATE_PAYMENT_CONFLICT,
        idempotencyKey: payload.idempotencyKey,
      });

      await this.prisma.refund.update({
        where: { id: payload.refundId },
        data: {
          stripeRefundId: created.refundId,
          attemptCount: { increment: 1 },
          errorMessage: null,
        },
      });
    } catch (error) {
      refundQueuedForRetry = true;
      await this.prisma.refund.update({
        where: { id: payload.refundId },
        data: {
          attemptCount: { increment: 1 },
          errorMessage: this.stripeService.sanitizeErrorMessage(error),
        },
      });
      this.logger.error(
        JSON.stringify({
          event: 'late_payment_refund_api_failed_will_retry',
          refundId: payload.refundId,
          bookingId: payload.bookingId,
        }),
      );
    }

    const total = this.pricingService.formatUsdCents(payload.amountCents);
    await this.notificationsService.sendLatePaymentRefund({
      bookingId: payload.bookingId,
      userId: payload.customerId,
      email: payload.customerEmail,
      sourceEventId: payload.sourceEventId,
      context: {
        recipientName: payload.customerFirstName,
        businessName: payload.businessName,
        serviceName: payload.serviceName,
        bookingNumber: payload.bookingNumber,
        appointmentLocalTime: formatLocalDisplayTime(payload.startAt, payload.timezone),
        totalFormatted: total,
        refundFormatted: total,
        currency: 'USD',
        refundQueuedForRetry,
      },
    });
  }
}
