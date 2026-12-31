import { Controller, Headers, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiExcludeEndpoint,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { ApiErrorResponseDto } from '../../common/dto/api-response.dto';
import type { RawBodyRequest } from '../../main.config';
import {
  PaymentsWebhookService,
  type WebhookProcessResult,
} from './payments-webhook.service';
import { StripeService } from './stripe.service';

@ApiTags('Webhooks')
@Controller('webhooks')
export class WebhooksController {
  constructor(
    private readonly stripeService: StripeService,
    private readonly webhookService: PaymentsWebhookService,
  ) {}

  @Public()
  @SkipThrottle()
  @Post('stripe')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Stripe webhook processed.')
  @ApiOperation({
    summary: 'Receive signed Stripe webhook events (raw-body HMAC verification, idempotent)',
  })
  @ApiOkResponse({ description: 'Webhook processed, ignored, or safely deduplicated.' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiExcludeEndpoint(false)
  async handleStripeWebhook(
    @Req() req: RawBodyRequest,
    @Headers('stripe-signature') signature: string | undefined,
  ): Promise<WebhookProcessResult> {
    const event = this.stripeService.constructWebhookEvent(req.rawBody, signature);
    return this.webhookService.handleVerifiedEvent(event);
  }
}
