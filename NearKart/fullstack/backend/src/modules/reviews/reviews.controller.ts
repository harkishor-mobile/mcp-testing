import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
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
import { Public } from '../../common/decorators/public.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import {
  ApiErrorResponseDto,
  ApiValidationErrorResponseDto,
  type PaginatedData,
} from '../../common/dto/api-response.dto';
import {
  CreateReviewDto,
  ListReviewsQueryDto,
  type PublicReviewDto,
} from './reviews.dto';
import { ReviewsService } from './reviews.service';

@ApiTags('Reviews')
@Controller()
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Post('bookings/:id/review')
  @ApiBearerAuth('bearerAuth')
  @Roles(UserRole.CUSTOMER, UserRole.BUSINESS_OWNER)
  @ResponseMessage('Review submitted successfully.')
  @ApiOperation({
    summary:
      'Submit a verified review for a COMPLETED booking (non-self, atomic business rating update)',
  })
  @ApiCreatedResponse({ description: 'Created review (exposes firstName + lastInitial only).' })
  @ApiBadRequestResponse({ type: ApiValidationErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  async createReview(
    @Param('id', ParseUUIDPipe) bookingId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateReviewDto,
  ): Promise<PublicReviewDto> {
    return this.reviewsService.createReview(bookingId, user.id, dto);
  }

  @Public()
  @Get('businesses/:slug/reviews')
  @ResponseMessage('Reviews retrieved successfully.')
  @ApiOperation({
    summary: 'List paginated public visible reviews for an ACTIVE business (zero private PII)',
  })
  @ApiOkResponse({ description: 'Paginated reviews showing firstName + lastInitial only.' })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  async listBusinessReviews(
    @Param('slug') slug: string,
    @Query() query: ListReviewsQueryDto,
  ): Promise<PaginatedData<PublicReviewDto>> {
    return this.reviewsService.listPublicReviews(slug, query);
  }
}
