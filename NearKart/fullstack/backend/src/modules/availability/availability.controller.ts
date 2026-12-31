import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { ApiErrorResponseDto } from '../../common/dto/api-response.dto';
import {
  AvailabilityQueryDto,
  type AvailabilityResponseDto,
} from './availability.dto';
import { AvailabilityService } from './availability.service';

@ApiTags('Availability')
@Public()
@Controller('businesses/:slug/availability')
export class AvailabilityController {
  constructor(private readonly availabilityService: AvailabilityService) {}

  @Get()
  @ResponseMessage('Available time slots retrieved successfully.')
  @ApiOperation({
    summary: 'Compute DST-safe America/Chicago available slots for a service and local date',
  })
  @ApiOkResponse({ description: 'Available start/end UTC slots with local display time.' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  async getAvailability(
    @Param('slug') slug: string,
    @Query() query: AvailabilityQueryDto,
  ): Promise<AvailabilityResponseDto> {
    return this.availabilityService.getPublicAvailability(slug, query.serviceId, query.date);
  }
}
