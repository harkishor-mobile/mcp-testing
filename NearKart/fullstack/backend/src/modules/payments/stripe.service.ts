import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { RefundReason } from '@prisma/client';
import Stripe from 'stripe';
import type { ValidatedEnv } from '../../config/env.validation';

export interface CreateCheckoutSessionInput {
  bookingId: string;
  bookingNumber: string;
  businessId: string;
  businessName: string;
  serviceName: string;
  customerId: string;
  customerEmail: string;
  amountCents: number;
  currency: 'USD';
  expiresAt: Date;
}

export interface CreateCheckoutSessionOutput {
  sessionId: string;
  checkoutUrl: string;
}

export interface CreateRefundInput {
  paymentIntentId: string;
  amountCents: number;
  refundId: string;
  bookingId: string;
  reason: RefundReason;
  idempotencyKey: string;
}

export interface CreateRefundOutput {
  refundId: string;
  status: string | null;
}

/**
 * Isolated Stripe TEST-mode client wrapper (ADR-01, ADR-02, ADR-10, ADR-15, NK-7).
 * - Uses official Stripe SDK; works with both sk_test_ and rk_test_ in test mode.
 * - Fails closed whenever STRIPE_LIVE_MODE is true (live payments unauthorized).
 * - Never logs secret keys, webhook secrets, or raw payment details.
 */
@Injectable()
export class StripeService {
  private readonly logger = new Logger(StripeService.name);
  private readonly stripe: Stripe | null;
  private readonly liveMode: boolean;
  private readonly webhookSecret: string;
  private readonly successUrlTemplate: string;
  private readonly cancelUrlTemplate: string;

  constructor(private readonly configService: ConfigService<ValidatedEnv, true>) {
    this.liveMode = this.configService.get('STRIPE_LIVE_MODE', { infer: true });
    this.webhookSecret = this.configService.get('STRIPE_WEBHOOK_SECRET', { infer: true });
    this.successUrlTemplate = this.configService.get('STRIPE_SUCCESS_URL', { infer: true });
    this.cancelUrlTemplate = this.configService.get('STRIPE_CANCEL_URL', { infer: true });

    if (this.liveMode) {
      this.stripe = null;
      return;
    }

    const secretKey = this.configService.get('STRIPE_SECRET_KEY', { infer: true });
    this.stripe = new Stripe(secretKey, {
      maxNetworkRetries: 1,
      timeout: 15_000,
    });
  }

  private requireClient(): Stripe {
    if (this.liveMode || !this.stripe) {
      throw new ServiceUnavailableException(
        'Stripe live mode is not authorized. Payments remain blocked until legal/accounting validation and explicit production sign-off are complete.',
      );
    }
    return this.stripe;
  }

  isLiveMode(): boolean {
    return this.liveMode;
  }

  async createCheckoutSession(
    input: CreateCheckoutSessionInput,
  ): Promise<CreateCheckoutSessionOutput> {
    const client = this.requireClient();

    const successUrl = this.buildReturnUrl(this.successUrlTemplate, input.bookingId);
    const cancelUrl = this.buildReturnUrl(this.cancelUrlTemplate, input.bookingId);
    const expiresAtUnix = Math.floor(input.expiresAt.getTime() / 1000);

    try {
      const session = await client.checkout.sessions.create(
        {
          mode: 'payment',
          customer_email: input.customerEmail,
          expires_at: expiresAtUnix,
          success_url: successUrl,
          cancel_url: cancelUrl,
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: input.currency.toLowerCase(),
                unit_amount: input.amountCents,
                product_data: {
                  name: `${input.serviceName} — ${input.businessName}`,
                  description: `Booking ${input.bookingNumber}`,
                },
              },
            },
          ],
          metadata: {
            bookingId: input.bookingId,
            bookingNumber: input.bookingNumber,
            businessId: input.businessId,
            customerId: input.customerId,
          },
          payment_intent_data: {
            metadata: {
              bookingId: input.bookingId,
              bookingNumber: input.bookingNumber,
              businessId: input.businessId,
              customerId: input.customerId,
            },
          },
        },
        {
          idempotencyKey: `checkout-${input.bookingId}`,
        },
      );

      if (!session.id || !session.url) {
        this.logger.warn(
          JSON.stringify({
            event: 'stripe_checkout_missing_url',
            bookingId: input.bookingId,
          }),
        );
        throw new BadGatewayException('Payment provider did not return a checkout URL.');
      }

      return {
        sessionId: session.id,
        checkoutUrl: session.url,
      };
    } catch (error) {
      if (
        error instanceof BadGatewayException ||
        error instanceof ServiceUnavailableException
      ) {
        throw error;
      }
      this.logger.warn(
        JSON.stringify({
          event: 'stripe_checkout_create_failed',
          bookingId: input.bookingId,
          errorType: this.extractStripeErrorType(error),
        }),
      );
      throw new BadGatewayException(
        'Unable to initialize payment session. Please try again.',
      );
    }
  }

  /**
   * The result page needs the booking id, so it is added when the configured URL leaves it out.
   * Plain text, because URL encoding would break Stripe's own {CHECKOUT_SESSION_ID} placeholder.
   */
  private buildReturnUrl(template: string, bookingId: string): string {
    const id = encodeURIComponent(bookingId);
    const url = template.replace('{BOOKING_ID}', id);
    if (/[?&]bookingId=/.test(url)) {
      return url;
    }
    return `${url}${url.includes('?') ? '&' : '?'}bookingId=${id}`;
  }

  async retrieveCheckoutSession(sessionId: string): Promise<Stripe.Checkout.Session> {
    const client = this.requireClient();
    return client.checkout.sessions.retrieve(sessionId);
  }

  async expireCheckoutSession(
    sessionId: string,
  ): Promise<{ outcome: 'expired' | 'already_completed' | 'already_expired' }> {
    const client = this.requireClient();

    try {
      await client.checkout.sessions.expire(sessionId);
      return { outcome: 'expired' };
    } catch (error) {
      // Check current session state to distinguish already-paid race vs already-expired session.
      try {
        const current = await client.checkout.sessions.retrieve(sessionId);
        if (current.payment_status === 'paid' || current.status === 'complete') {
          return { outcome: 'already_completed' };
        }
        if (current.status === 'expired') {
          return { outcome: 'already_expired' };
        }
      } catch {
        this.logger.warn(
          JSON.stringify({
            event: 'stripe_expire_fallback_retrieve_failed',
            sessionId,
          }),
        );
      }
      this.logger.warn(
        JSON.stringify({
          event: 'stripe_session_expire_failed',
          sessionId,
          errorType: this.extractStripeErrorType(error),
        }),
      );
      throw new BadGatewayException('Unable to expire checkout session.');
    }
  }

  async createRefund(input: CreateRefundInput): Promise<CreateRefundOutput> {
    const client = this.requireClient();

    const refund = await client.refunds.create(
      {
        payment_intent: input.paymentIntentId,
        amount: input.amountCents,
        reason: 'requested_by_customer',
        metadata: {
          refundId: input.refundId,
          bookingId: input.bookingId,
          reason: input.reason,
        },
      },
      {
        idempotencyKey: input.idempotencyKey,
      },
    );

    return {
      refundId: refund.id,
      status: refund.status,
    };
  }

  async listRefundsForPaymentIntent(paymentIntentId: string): Promise<Stripe.Refund[]> {
    const client = this.requireClient();
    const list = await client.refunds.list({
      payment_intent: paymentIntentId,
      limit: 100,
    });
    return list.data;
  }

  constructWebhookEvent(rawBody: Buffer | undefined, signature: string | undefined): Stripe.Event {
    const client = this.requireClient();

    if (!rawBody || !Buffer.isBuffer(rawBody) || rawBody.length === 0) {
      throw new BadRequestException('Missing raw webhook request body.');
    }
    if (!signature || signature.trim().length === 0) {
      throw new BadRequestException('Missing Stripe-Signature header.');
    }

    try {
      const event = client.webhooks.constructEvent(rawBody, signature, this.webhookSecret);
      if (event.livemode) {
        throw new ServiceUnavailableException(
          'Live Stripe webhook events are rejected while STRIPE_LIVE_MODE authorization is pending.',
        );
      }
      return event;
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error;
      }
      this.logger.warn(
        JSON.stringify({
          event: 'stripe_webhook_signature_invalid',
          errorType: this.extractStripeErrorType(error),
        }),
      );
      throw new BadRequestException('Invalid Stripe webhook signature.');
    }
  }

  sanitizeErrorMessage(error: unknown): string {
    if (error && typeof error === 'object' && 'type' in error) {
      const stripeErr = error as { type?: unknown; code?: unknown };
      const t = typeof stripeErr.type === 'string' ? stripeErr.type : 'stripe_error';
      const c = typeof stripeErr.code === 'string' ? `:${stripeErr.code}` : '';
      return `${t}${c}`.slice(0, 200);
    }
    if (error instanceof Error) {
      return error.name.slice(0, 100);
    }
    return 'unknown_error';
  }

  private extractStripeErrorType(error: unknown): string {
    if (error && typeof error === 'object' && 'type' in error) {
      const t = (error as { type?: unknown }).type;
      if (typeof t === 'string') {
        return t;
      }
    }
    return error instanceof Error ? error.name : 'unknown';
  }
}
