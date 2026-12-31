import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import type { Prisma } from '@prisma/client';
import type { ValidatedEnv } from '../../config/env.validation';
import { PrismaService } from '../../prisma/prisma.service';

export interface WebhookRedactionResult {
  redactedCount: number;
  failedCount: number;
  batchesProcessed: number;
  retentionDays: number;
  skippedLocked: boolean;
}

const REDACTED_PLACEHOLDER = '[REDACTED]';
const BATCH_SIZE = 50;
const MAX_BATCHES_PER_RUN = 20;

/**
 * Keys inside Stripe webhook event JSON payloads that may carry customer
 * billing/contact PII. Non-PII structural identifiers (id, object, type,
 * status, amount_total, currency, metadata.bookingId/refundId) are preserved.
 */
const PII_KEYS = new Set<string>([
  'email',
  'receipt_email',
  'customer_email',
  'phone',
  'name',
  'address',
  'billing_details',
  'customer_details',
  'shipping',
  'shipping_details',
  'line1',
  'line2',
  'city',
  'state',
  'postal_code',
  'tax_ids',
  'ip_address',
  'user_agent',
  'fingerprint',
  'last4',
]);

/**
 * Recursively redacts PII fields from a Stripe webhook JSON payload while
 * preserving event audit metadata and non-PII reconciliation fields.
 */
export function redactStripePayloadPii(input: unknown): unknown {
  if (Array.isArray(input)) {
    return input.map((item) => redactStripePayloadPii(item));
  }
  if (input === null || typeof input !== 'object') {
    return input;
  }

  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (PII_KEYS.has(key.toLowerCase())) {
      out[key] = value === null ? null : REDACTED_PLACEHOLDER;
      continue;
    }
    out[key] = redactStripePayloadPii(value);
  }
  return out;
}

/**
 * Daily webhook PII redaction job (ADR-15 #6, NEW-6, NK-8).
 * - Processes StripeWebhookEvent rows older than WEBHOOK_PAYLOAD_RETENTION_DAYS (default 90)
 *   where redactedAt IS NULL in safe batches of 50 (max 1,000 rows per run).
 * - Preserves stripeEventId, eventType, apiVersion, processingStatus, timestamps,
 *   retryCount, errorMessage, and non-PII payload structure. Never deletes rows.
 * - Guarded by a transaction-scoped 64-bit advisory lock (Neon PgBouncer safe).
 * - Logs only aggregate counts and sanitized error names (never PII or payloads).
 */
@Injectable()
export class WebhookPiiRedactionService {
  private readonly logger = new Logger(WebhookPiiRedactionService.name);
  private readonly retentionDays: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService<ValidatedEnv, true>,
  ) {
    this.retentionDays = this.configService.get('WEBHOOK_PAYLOAD_RETENTION_DAYS', {
      infer: true,
    });
  }

  @Cron('0 3 * * *', { timeZone: 'America/Chicago' })
  async redactExpiredWebhookPii(now: Date = new Date()): Promise<WebhookRedactionResult> {
    const cutoff = new Date(now.getTime() - this.retentionDays * 86_400_000);
    let redactedCount = 0;
    let failedCount = 0;
    let batchesProcessed = 0;
    let skippedLocked = false;

    for (let batchIndex = 0; batchIndex < MAX_BATCHES_PER_RUN; batchIndex += 1) {
      const fetchResult = await this.prisma.$transaction(async (tx) => {
        const lockRows = await tx.$queryRaw<Array<{ locked: boolean }>>`
          SELECT pg_try_advisory_xact_lock(hashtextextended('nearkart:job:webhook-pii-redaction', 0)) AS locked
        `;
        if (!lockRows[0]?.locked) {
          return { locked: false, candidates: [] as Array<{ id: string; payload: Prisma.JsonValue }> };
        }

        const candidates = await tx.stripeWebhookEvent.findMany({
          where: {
            createdAt: { lt: cutoff },
            redactedAt: null,
          },
          select: {
            id: true,
            payload: true,
          },
          orderBy: { createdAt: 'asc' },
          take: BATCH_SIZE,
        });

        return { locked: true, candidates };
      });

      if (!fetchResult.locked) {
        skippedLocked = true;
        break;
      }

      const { candidates } = fetchResult;
      if (candidates.length === 0) {
        break;
      }

      let batchRedacted = 0;
      let batchFailed = 0;
      const stampedAt = new Date();

      // Update each row independently with conditional redactedAt IS NULL so one row
      // failure never rolls back or aborts the rest of the batch (true partial-failure safety).
      for (const row of candidates) {
        try {
          const redactedPayload = redactStripePayloadPii(row.payload);
          const updated = await this.prisma.stripeWebhookEvent.updateMany({
            where: {
              id: row.id,
              redactedAt: null,
            },
            data: {
              payload: redactedPayload as Prisma.InputJsonValue,
              redactedAt: stampedAt,
            },
          });
          if (updated.count > 0) {
            batchRedacted += 1;
          }
        } catch (error) {
          batchFailed += 1;
          this.logger.warn(
            JSON.stringify({
              event: 'webhook_pii_redaction_row_failed',
              eventRecordId: row.id,
              errorType: error instanceof Error ? error.name : 'unknown',
            }),
          );
        }
      }

      batchesProcessed += 1;
      redactedCount += batchRedacted;
      failedCount += batchFailed;

      // Avoid infinite loop if every row in this batch failed.
      if (candidates.length < BATCH_SIZE || batchRedacted === 0) {
        break;
      }
    }

    this.logger.log(
      JSON.stringify({
        event: 'webhook_pii_redaction_completed',
        retentionDays: this.retentionDays,
        batchesProcessed,
        redactedCount,
        failedCount,
        skippedLocked,
      }),
    );

    return {
      redactedCount,
      failedCount,
      batchesProcessed,
      retentionDays: this.retentionDays,
      skippedLocked,
    };
  }
}
