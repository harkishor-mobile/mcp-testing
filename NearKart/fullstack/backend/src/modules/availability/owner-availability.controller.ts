import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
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
  CreateBlockedTimeDto,
  ListBlockedTimesQueryDto,
  ReplaceBusinessHoursDto,
} from './availability.dto';
import { AvailabilityService } from './availability.service';

@ApiTags('Owner - Availability')
@ApiBearerAuth('bearerAuth')
@Roles(UserRole.BUSINESS_OWNER)
@Controller('owner/availability')
export class OwnerAvailabilityController {
  constructor(private readonly availabilityService: AvailabilityService) {}

  @Get('hours')
  @ResponseMessage('Operating hours retrieved successfully.')
  @ApiOperation({ summary: 'Get weekly operating hours for the owner business' })
  @ApiOkResponse({ description: 'Weekly operating hours ordered Sunday (0) through Saturday (6).' })
  async getHours(@CurrentUser() user: AuthenticatedUser) {
    return this.availabilityService.getOwnerHours(user.id);
  }

  @Put('hours')
  @ResponseMessage('Operating hours updated successfully.')
  @ApiOperation({
    summary:
      'Replace weekly operating hours (warns about impacted confirmed bookings; no auto-cancel)',
  })
  @ApiOkResponse({ description: 'Updated hours plus optional impactedBookings warning.' })
  @ApiBadRequestResponse({ type: ApiValidationErrorResponseDto })
  async replaceHours(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ReplaceBusinessHoursDto,
  ) {
    return this.availabilityService.replaceOwnerHours(user.id, dto);
  }

  @Get('blocked-times')
  @ResponseMessage('Blocked times retrieved successfully.')
  @ApiOperation({
    summary: 'List blocked times / closures with pagination, search (reason), date range, and sorting',
  })
  @ApiOkResponse({ description: 'Paginated blocked time ranges.' })
  @ApiBadRequestResponse({ type: ApiValidationErrorResponseDto })
  async listBlockedTimes(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListBlockedTimesQueryDto,
  ) {
    return this.availabilityService.listOwnerBlockedTimes(user.id, query);
  }

  @Post('blocked-times')
  @ResponseMessage('Blocked time created successfully.')
  @ApiOperation({
    summary:
      'Create a blocked time or holiday closure (warns about overlapping confirmed bookings)',
  })
  @ApiCreatedResponse({ description: 'Created blocked time plus optional impactedBookings warning.' })
  @ApiBadRequestResponse({ type: ApiValidationErrorResponseDto })
  async createBlockedTime(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateBlockedTimeDto,
  ) {
    return this.availabilityService.createBlockedTime(user.id, dto);
  }

  @Delete('blocked-times/:id')
  @ResponseMessage('Blocked time deleted successfully.')
  @ApiOperation({ summary: 'Delete a blocked time owned by the authenticated business owner' })
  @ApiOkResponse({ description: 'Blocked time deleted.' })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  async deleteBlockedTime(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.availabilityService.deleteBlockedTime(user.id, id);
  }
}
