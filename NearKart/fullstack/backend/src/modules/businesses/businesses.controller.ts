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
import {
  ApiErrorResponseDto,
  ApiValidationErrorResponseDto,
  type PaginatedData,
} from '../../common/dto/api-response.dto';
import {
  SearchBusinessesQueryDto,
  type PublicBusinessCardDto,
} from './businesses.dto';
import { BusinessesService } from './businesses.service';

@ApiTags('Businesses')
@Public()
@Controller('businesses')
export class BusinessesController {
  constructor(private readonly businessesService: BusinessesService) {}

  @Get()
  @ResponseMessage('Businesses retrieved successfully.')
  @ApiOperation({
    summary:
      'Search ACTIVE Greater Austin businesses (keyword, category, distance in miles, price, rating, sort, pagination)',
  })
  @ApiOkResponse({ description: 'Paginated list of public business cards (no nextAvailableSlot).' })
  @ApiBadRequestResponse({ type: ApiValidationErrorResponseDto })
  async search(
    @Query() query: SearchBusinessesQueryDto,
  ): Promise<PaginatedData<PublicBusinessCardDto>> {
    return this.businessesService.searchPublicBusinesses(query);
  }

  @Get(':slug')
  @ResponseMessage('Business profile retrieved successfully.')
  @ApiOperation({ summary: 'Get public profile of an ACTIVE business by slug' })
  @ApiOkResponse({ description: 'Public business profile, gallery, hours, and active services.' })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  async getBySlug(@Param('slug') slug: string) {
    return this.businessesService.getPublicBusinessBySlug(slug);
  }
}
