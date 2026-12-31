import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiExtraModels,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import {
  ApiErrorResponseDto,
  ApiValidationErrorResponseDto,
} from '../../common/dto/api-response.dto';
import { GeoapifyService } from './geoapify.service';
import {
  AutocompleteQueryDto,
  GeocodeQueryDto,
  NormalizedAddressDto,
} from './location.dto';

@ApiTags('Location')
@ApiExtraModels(NormalizedAddressDto)
@Controller('location')
export class LocationController {
  constructor(private readonly geoapifyService: GeoapifyService) {}

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Get('autocomplete')
  @ResponseMessage('Address suggestions retrieved successfully.')
  @ApiOperation({
    summary: 'Search Greater Austin addresses (server-side Geoapify proxy, throttled 20/min/IP)',
  })
  @ApiOkResponse({
    schema: {
      properties: {
        success: { type: 'boolean', example: true },
        message: { type: 'string', example: 'Address suggestions retrieved successfully.' },
        status: { type: 'number', example: 200 },
        data: { type: 'array', items: { $ref: getSchemaPath(NormalizedAddressDto) } },
        timestamp: { type: 'string', example: '2026-12-31T10:00:00.000Z' },
      },
    },
  })
  @ApiBadRequestResponse({ type: ApiValidationErrorResponseDto })
  @ApiServiceUnavailableResponse({ type: ApiErrorResponseDto })
  async autocomplete(
    @Query() query: AutocompleteQueryDto,
  ): Promise<NormalizedAddressDto[]> {
    return this.geoapifyService.autocomplete(query.q, query.limit ?? 5);
  }

  @ApiBearerAuth('bearerAuth')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Get('geocode')
  @ResponseMessage('Address geocoded successfully.')
  @ApiOperation({
    summary: 'Validate and geocode a Greater Austin street address (Bearer auth required)',
  })
  @ApiOkResponse({
    schema: {
      properties: {
        success: { type: 'boolean', example: true },
        message: { type: 'string', example: 'Address geocoded successfully.' },
        status: { type: 'number', example: 200 },
        data: { $ref: getSchemaPath(NormalizedAddressDto) },
        timestamp: { type: 'string', example: '2026-12-31T10:00:00.000Z' },
      },
    },
  })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiServiceUnavailableResponse({ type: ApiErrorResponseDto })
  async geocode(@Query() query: GeocodeQueryDto): Promise<NormalizedAddressDto> {
    return this.geoapifyService.geocodeAddress(query.address, true);
  }
}
