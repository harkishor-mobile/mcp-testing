import {
  Body,
  ConflictException,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Response } from 'express';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../common/decorators/current-user.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import {
  ApiErrorResponseDto,
  ApiValidationErrorResponseDto,
} from '../../common/dto/api-response.dto';
import {
  CancelBookingDto,
  CreateBookingDto,
  ListBookingsQueryDto,
} from './bookings.dto';
import { BookingsService } from './bookings.service';

@ApiTags('Bookings')
@ApiBearerAuth('bearerAuth')
@Roles(UserRole.CUSTOMER, UserRole.BUSINESS_OWNER)
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description: 'Optional client idempotency key (max 100 chars) to safely retry booking creation.',
  })
  @ApiOperation({
    summary:
      'Create a temporary booking hold and Stripe TEST-mode Checkout Session (server-side pricing)',
  })
  @ApiCreatedResponse({ description: 'Booking hold and Checkout URL created.' })
  @ApiOkResponse({ description: 'Idempotent replay returning existing active Checkout URL.' })
  @ApiBadRequestResponse({ type: ApiValidationErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  async createBooking(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateBookingDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    try {
      const outcome = await this.bookingsService.createBooking(
        user.id,
        dto,
        idempotencyKey,
      );
      res.status(outcome.replayed ? HttpStatus.OK : HttpStatus.CREATED);
      return {
        booking: outcome.booking,
        checkoutUrl: outcome.checkoutUrl,
      };
    } catch (error) {
      if (error instanceof ConflictException) {
        const body = error.getResponse();
        if (
          typeof body === 'object' &&
          body !== null &&
          'code' in body &&
          (body as { code?: unknown }).code === 'CHECKOUT_IN_PROGRESS'
        ) {
          res.setHeader('Retry-After', '2');
        }
      }
      throw error;
    }
  }

  @Get('me')
  @ResponseMessage('Bookings retrieved successfully.')
  @ApiOperation({ summary: 'List paginated bookings created by the authenticated user' })
  @ApiOkResponse({ description: 'Paginated list of customer bookings.' })
  async listMyBookings(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListBookingsQueryDto,
  ) {
    return this.bookingsService.listCustomerBookings(user.id, query);
  }

  @Get(':id')
  @ResponseMessage('Booking retrieved successfully.')
  @ApiOperation({ summary: 'Get booking details (customer or business owner only)' })
  @ApiOkResponse({ description: 'Booking, payment, and refund records.' })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  async getBooking(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.bookingsService.getBookingById(id, user.id);
  }

  @Post(':id/checkout-session')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Checkout session retrieved successfully.')
  @ApiOperation({
    summary: 'Resume an active unexpired PENDING_PAYMENT Stripe Checkout URL',
  })
  @ApiOkResponse({ description: 'Active Checkout URL returned.' })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  async resumeCheckoutSession(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    try {
      return await this.bookingsService.resumeCheckoutSession(id, user.id);
    } catch (error) {
      if (error instanceof ConflictException) {
        const body = error.getResponse();
        if (
          typeof body === 'object' &&
          body !== null &&
          'code' in body &&
          (body as { code?: unknown }).code === 'CHECKOUT_IN_PROGRESS'
        ) {
          res.setHeader('Retry-After', '2');
        }
      }
      throw error;
    }
  }

  @Post(':id/cancel')
  @ApiOperation({
    summary:
      'Cancel customer booking (blocked at/after startAt; refund per snapshotted 12/24/48h cutoff)',
  })
  @ApiOkResponse({ description: 'Booking cancelled (200).' })
  @ApiAcceptedResponse({
    description:
      'Booking cancelled while payment completed concurrently; automatic full refund finalizing (202).',
  })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  async cancelBooking(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CancelBookingDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const outcome = await this.bookingsService.cancelByCustomer(id, user.id, dto);
    res.status(outcome.statusCode);
    return {
      booking: outcome.booking,
      paymentStatus: outcome.paymentStatus,
      message: outcome.message,
    };
  }
}
