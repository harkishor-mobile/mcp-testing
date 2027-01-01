import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import type { ValidatedEnv } from '../../src/config/env.validation';
import { StripeService } from '../../src/modules/payments/stripe.service';

const TEST_WEBHOOK_SECRET = 'whsec_unit_test_secret_12345';

function makeConfig(overrides: Partial<ValidatedEnv> = {}): ConfigService<ValidatedEnv, true> {
  const values: Partial<ValidatedEnv> = {
    STRIPE_LIVE_MODE: false,
    STRIPE_SECRET_KEY: 'rk_test_unit_placeholder_key',
    STRIPE_WEBHOOK_SECRET: TEST_WEBHOOK_SECRET,
    STRIPE_SUCCESS_URL:
      'http://localhost:3000/checkout/result?bookingId={BOOKING_ID}&session_id={CHECKOUT_SESSION_ID}',
    STRIPE_CANCEL_URL:
      'http://localhost:3000/checkout/result?bookingId={BOOKING_ID}&cancelled=true',
    ...overrides,
  };
  return {
    get: (key: keyof ValidatedEnv) => values[key],
  } as unknown as ConfigService<ValidatedEnv, true>;
}

describe('StripeService', () => {
  it.each([
    [
      'http://localhost:3000/booking/success',
      'http://localhost:3000/booking/success?bookingId=bkg-1',
    ],
    [
      'http://localhost:3000/checkout/result?session_id={CHECKOUT_SESSION_ID}',
      'http://localhost:3000/checkout/result?session_id={CHECKOUT_SESSION_ID}&bookingId=bkg-1',
    ],
    [
      'http://localhost:3000/checkout/result?bookingId={BOOKING_ID}',
      'http://localhost:3000/checkout/result?bookingId=bkg-1',
    ],
  ])('always returns to the site with the booking id (%s)', async (template, expected) => {
    const service = new StripeService(makeConfig({ STRIPE_SUCCESS_URL: template }));
    const client = (service as unknown as { stripe: Stripe }).stripe;
    const create = jest
      .spyOn(client.checkout.sessions, 'create')
      .mockResolvedValue({ id: 'cs_1', url: 'https://checkout.stripe.com/c/1' } as never);

    await service.createCheckoutSession({
      bookingId: 'bkg-1',
      bookingNumber: 'NK-1',
      businessId: 'biz-1',
      businessName: 'Studio',
      serviceName: 'Facial',
      customerId: 'c-1',
      customerEmail: 'c@example.com',
      amountCents: 9500,
      currency: 'USD',
      expiresAt: new Date('2027-01-15T15:00:00.000Z'),
    });

    expect(create.mock.calls[0][0]).toMatchObject({ success_url: expected });
  });

  it('initializes with rk_test_ restricted key in test mode and verifies valid raw-body HMAC signature', () => {
    const service = new StripeService(makeConfig());
    const helper = new Stripe('sk_test_helper_only');

    const payload = JSON.stringify({
      id: 'evt_test_001',
      object: 'event',
      type: 'checkout.session.completed',
      livemode: false,
      data: { object: { id: 'cs_test_1' } },
    });
    const rawBody = Buffer.from(payload, 'utf8');
    const sig = helper.webhooks.generateTestHeaderString({
      payload,
      secret: TEST_WEBHOOK_SECRET,
    });

    const event = service.constructWebhookEvent(rawBody, sig);
    expect(event.id).toBe('evt_test_001');
    expect(event.livemode).toBe(false);
  });

  it('rejects missing raw body or missing signature with 400', () => {
    const service = new StripeService(makeConfig());
    expect(() => service.constructWebhookEvent(undefined, 't=1,v1=abc')).toThrow(
      BadRequestException,
    );
    expect(() => service.constructWebhookEvent(Buffer.from('{}'), undefined)).toThrow(
      BadRequestException,
    );
  });

  it('rejects tampered raw body / invalid signature with 400', () => {
    const service = new StripeService(makeConfig());
    const helper = new Stripe('sk_test_helper_only');
    const original = JSON.stringify({ id: 'evt_1', livemode: false });
    const sig = helper.webhooks.generateTestHeaderString({
      payload: original,
      secret: TEST_WEBHOOK_SECRET,
    });
    const tampered = Buffer.from(JSON.stringify({ id: 'evt_tampered', livemode: false }));

    expect(() => service.constructWebhookEvent(tampered, sig)).toThrow(BadRequestException);
  });

  it('rejects livemode=true webhook events while live authorization is pending', () => {
    const service = new StripeService(makeConfig());
    const helper = new Stripe('sk_test_helper_only');
    const payload = JSON.stringify({
      id: 'evt_live_001',
      object: 'event',
      type: 'checkout.session.completed',
      livemode: true,
      data: { object: { id: 'cs_live_1' } },
    });
    const sig = helper.webhooks.generateTestHeaderString({
      payload,
      secret: TEST_WEBHOOK_SECRET,
    });

    expect(() => service.constructWebhookEvent(Buffer.from(payload), sig)).toThrow(
      ServiceUnavailableException,
    );
  });

  it('fails closed on Checkout and webhook operations when STRIPE_LIVE_MODE=true', async () => {
    const service = new StripeService(makeConfig({ STRIPE_LIVE_MODE: true }));
    expect(service.isLiveMode()).toBe(true);

    await expect(
      service.createCheckoutSession({
        bookingId: 'b1',
        bookingNumber: 'NK-000001',
        businessId: 'biz1',
        businessName: 'Studio',
        serviceName: 'Facial',
        customerId: 'c1',
        customerEmail: 'c@example.com',
        amountCents: 9500,
        currency: 'USD',
        expiresAt: new Date(Date.now() + 30 * 60_000),
      }),
    ).rejects.toThrow(ServiceUnavailableException);

    expect(() => service.constructWebhookEvent(Buffer.from('{}'), 't=1,v1=abc')).toThrow(
      ServiceUnavailableException,
    );
  });
});
