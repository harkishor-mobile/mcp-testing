import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ValidatedEnv } from '../../config/env.validation';

export interface BookingPriceBreakdown {
  subtotalCents: number;
  taxCents: number;
  platformFeeCents: number;
  totalCents: number;
  currency: 'USD';
}

export interface TaxCalculator {
  calculateTaxCents(subtotalCents: number, currency: 'USD'): number;
}

/**
 * Placeholder MVP tax calculator pending ADR-02 professional validation.
 * IMPORTANT: Does NOT assert Texas/Greater Austin sales tax is legally zero.
 * Tax calculation and marketplace obligations remain pre-production blockers
 * before STRIPE_LIVE_MODE=true can ever be authorized.
 */
const pendingValidationTaxCalculator: TaxCalculator = {
  calculateTaxCents: () => 0,
};

/**
 * Authoritative server-side integer-cent pricing (ADR-02, NK-7).
 * - Never trusts frontend prices, durations, discounts, taxes, or totals.
 * - No platform commission in MVP (platformFeeCents = 0).
 * - Enforces Stripe minimum charge floor (priceCents >= 50 USD cents).
 * - Guarantees Payment.amountCents === Booking.totalCents invariant.
 */
@Injectable()
export class PricingService {
  private readonly defaultCurrency: 'USD';
  private taxCalculator: TaxCalculator = pendingValidationTaxCalculator;

  constructor(private readonly configService: ConfigService<ValidatedEnv, true>) {
    const currency = this.configService.get('DEFAULT_CURRENCY', { infer: true });
    if (currency !== 'USD') {
      throw new Error(`Unsupported currency configured: ${currency}. Only USD is supported.`);
    }
    this.defaultCurrency = 'USD';
  }

  calculateBookingTotals(servicePriceCents: number): BookingPriceBreakdown {
    if (
      !Number.isInteger(servicePriceCents) ||
      !Number.isFinite(servicePriceCents) ||
      servicePriceCents < 50
    ) {
      throw new BadRequestException(
        'Service price must be an integer amount of at least 50 USD cents.',
      );
    }

    const subtotalCents = servicePriceCents;
    const taxCents = this.taxCalculator.calculateTaxCents(subtotalCents, this.defaultCurrency);
    if (!Number.isInteger(taxCents) || taxCents < 0) {
      throw new Error('Tax calculator returned an invalid integer-cent amount.');
    }

    // ADR-02: No marketplace platform commission in MVP.
    const platformFeeCents = 0;
    const totalCents = subtotalCents + taxCents + platformFeeCents;

    if (!Number.isSafeInteger(totalCents) || totalCents < 50) {
      throw new BadRequestException('Calculated booking total is invalid.');
    }

    return {
      subtotalCents,
      taxCents,
      platformFeeCents,
      totalCents,
      currency: this.defaultCurrency,
    };
  }

  formatUsdCents(amountCents: number): string {
    const safe = Number.isInteger(amountCents) ? amountCents : 0;
    return `$${(safe / 100).toFixed(2)}`;
  }
}
