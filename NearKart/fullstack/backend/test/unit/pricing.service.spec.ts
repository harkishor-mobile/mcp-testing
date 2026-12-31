import { BadRequestException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { ValidatedEnv } from '../../src/config/env.validation';
import { PricingService } from '../../src/modules/payments/pricing.service';

function makeConfig(currency = 'USD'): ConfigService<ValidatedEnv, true> {
  return {
    get: (key: keyof ValidatedEnv) => (key === 'DEFAULT_CURRENCY' ? currency : undefined),
  } as unknown as ConfigService<ValidatedEnv, true>;
}

describe('PricingService', () => {
  it('calculates authoritative integer-cent totals in USD with 0% commission', () => {
    const service = new PricingService(makeConfig('USD'));
    const result = service.calculateBookingTotals(9500);

    expect(result).toEqual({
      subtotalCents: 9500,
      taxCents: 0,
      platformFeeCents: 0,
      totalCents: 9500,
      currency: 'USD',
    });
  });

  it('accepts minimum Stripe charge floor of 50 cents', () => {
    const service = new PricingService(makeConfig('USD'));
    expect(service.calculateBookingTotals(50).totalCents).toBe(50);
  });

  it.each([0, -100, 49, 95.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects invalid service priceCents: %p',
    (invalidPrice) => {
      const service = new PricingService(makeConfig('USD'));
      expect(() => service.calculateBookingTotals(invalidPrice)).toThrow(BadRequestException);
    },
  );

  it('rejects non-USD currency configuration', () => {
    expect(() => new PricingService(makeConfig('EUR'))).toThrow(/USD/);
  });

  it('formats integer cents to USD display string', () => {
    const service = new PricingService(makeConfig('USD'));
    expect(service.formatUsdCents(9500)).toBe('$95.00');
    expect(service.formatUsdCents(50)).toBe('$0.50');
    expect(service.formatUsdCents(12345)).toBe('$123.45');
  });
});
