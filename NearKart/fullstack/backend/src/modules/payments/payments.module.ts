import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { PaymentsCleanupService } from './payments-cleanup.service';
import { PaymentsWebhookService } from './payments-webhook.service';
import { PricingService } from './pricing.service';
import { StripeService } from './stripe.service';
import { WebhooksController } from './webhooks.controller';

@Module({
  imports: [NotificationsModule],
  controllers: [WebhooksController],
  providers: [
    PricingService,
    StripeService,
    PaymentsWebhookService,
    PaymentsCleanupService,
  ],
  exports: [
    PricingService,
    StripeService,
    PaymentsWebhookService,
    PaymentsCleanupService,
  ],
})
export class PaymentsModule {}
