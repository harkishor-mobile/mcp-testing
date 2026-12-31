import {
  Body,
  Controller,
  Get,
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
  ApiForbiddenResponse,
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
import { ApiErrorResponseDto } from '../../common/dto/api-response.dto';
import { CancelBookingDto, ListBookingsQueryDto } from './bookings.dto';
import { BookingsService } from './bookings.service';

@ApiTags('Owner - Bookings')
@ApiBearerAuth('bearerAuth')
@Roles(UserRole.BUSINESS_OWNER)
@Controller('owner/bookings')
export class OwnerBookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get()
  @ResponseMessage('Owner bookings retrieved successfully.')
  @ApiOperation({ summary: 'List paginated incoming bookings for the owner business' })
  @ApiOkResponse({ description: 'Paginated owner bookings list.' })
  async listOwnerBookings(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListBookingsQueryDto,
  ) {
    return this.bookingsService.listOwnerBookings(user.id, query);
  }

  @Post(':id/cancel')
  @ApiOperation({
    summary: 'Cancel an incoming booking as business owner (always 100% refund if confirmed)',
  })
  @ApiOkResponse({ description: 'Booking cancelled and refund queued if confirmed.' })
  @ApiAcceptedResponse({
    description: 'Cancel-vs-paid race handled; automatic full refund finalizing (202).',
  })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  async cancelOwnerBooking(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CancelBookingDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const outcome = await this.bookingsService.cancelByOwner(id, user.id, dto);
    res.status(outcome.statusCode);
    return {
      booking: outcome.booking,
      paymentStatus: outcome.paymentStatus,
      message: outcome.message,
    };
  }

  @Post(':id/complete')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Booking marked as completed.')
  @ApiOperation({ summary: 'Mark a confirmed booking COMPLETED (only at/after endAt)' })
  @ApiOkResponse({ description: 'Booking marked completed.' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  async completeBooking(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.bookingsService.markCompleted(id, user.id);
  }

  @Post(':id/no-show')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Booking marked as no-show.')
  @ApiOperation({
    summary: 'Mark a confirmed booking NO_SHOW (only at/after startAt + 15 minutes)',
  })
  @ApiOkResponse({ description: 'Booking marked no-show.' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  async markNoShow(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.bookingsService.markNoShow(id, user.id);
  }
}
