import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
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
  BusinessImageAltDto,
  CreateBusinessDto,
  ReorderBusinessImagesDto,
  UpdateBusinessDto,
  type BusinessImageDto,
  type OwnerBusinessResponseDto,
} from './businesses.dto';
import { BusinessesService, type UploadedFileInput } from './businesses.service';

const MAX_IMAGE_BYTES = 4_194_304; // 4 MB standard (NEW-9)

@ApiTags('Owner - Business')
@ApiBearerAuth('bearerAuth')
@Roles(UserRole.BUSINESS_OWNER)
@Controller('owner/business')
export class OwnerBusinessController {
  constructor(private readonly businessesService: BusinessesService) {}

  @Get()
  @ResponseMessage('Business profile retrieved successfully.')
  @ApiOperation({ summary: 'Get authenticated owner business profile and readiness checklist' })
  @ApiOkResponse({ description: 'Owner single business profile.' })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  async getMyBusiness(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OwnerBusinessResponseDto> {
    return this.businessesService.getMyBusiness(user.id);
  }

  @Post()
  @ResponseMessage('Business created in DRAFT status.')
  @ApiOperation({
    summary: 'Create owner single business profile (ADR-03, ADR-04 — Greater Austin geocoded)',
  })
  @ApiCreatedResponse({ description: 'Business created in DRAFT status pending manual approval.' })
  @ApiBadRequestResponse({ type: ApiValidationErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto, description: 'Owner already has a business' })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateBusinessDto,
  ): Promise<OwnerBusinessResponseDto> {
    return this.businessesService.createBusiness(user.id, dto);
  }

  @Patch()
  @ResponseMessage('Business profile updated successfully.')
  @ApiOperation({ summary: 'Update business details, scheduling params, or cancellation preset' })
  @ApiOkResponse({ description: 'Updated business profile (slug immutable post-approval).' })
  @ApiBadRequestResponse({ type: ApiValidationErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateBusinessDto,
  ): Promise<OwnerBusinessResponseDto> {
    return this.businessesService.updateBusiness(user.id, dto);
  }

  @Post('submit-for-review')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Business submitted for manual approval.')
  @ApiOperation({
    summary: 'Transition DRAFT -> PENDING_REVIEW after passing readiness checklist (ADR-04)',
  })
  @ApiOkResponse({ description: 'Business submitted for review.' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  async submitForReview(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OwnerBusinessResponseDto> {
    return this.businessesService.submitForReview(user.id);
  }

  @Post('pause')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Business paused successfully.')
  @ApiOperation({ summary: 'Pause an ACTIVE business listing (preserves confirmed bookings)' })
  @ApiOkResponse({ description: 'Business paused with optional upcoming-bookings warning.' })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  async pause(@CurrentUser() user: AuthenticatedUser) {
    return this.businessesService.pauseBusiness(user.id);
  }

  @Post('resume')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Business resumed successfully.')
  @ApiOperation({ summary: 'Resume a PAUSED business (requires >= 1 active service & active owner)' })
  @ApiOkResponse({ description: 'Business resumed to ACTIVE.' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto })
  async resume(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OwnerBusinessResponseDto> {
    return this.businessesService.resumeBusiness(user.id);
  }

  @Post('images')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
    }),
  )
  @ResponseMessage('Gallery image uploaded successfully.')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'JPEG, PNG, or WebP image (max 4 MB, magic-byte validated).',
        },
        altText: { type: 'string', maxLength: 200 },
      },
    },
  })
  @ApiOperation({ summary: 'Upload business gallery image (max 15 images, 4 MB, f_auto/q_auto)' })
  @ApiCreatedResponse({ description: 'Uploaded gallery image with derived thumbnail URL.' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiPayloadTooLargeResponse({ type: ApiErrorResponseDto })
  async uploadImage(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: UploadedFileInput | undefined,
    @Body() body: BusinessImageAltDto,
  ): Promise<BusinessImageDto> {
    return this.businessesService.uploadGalleryImage(user.id, file, body.altText);
  }

  @Patch('images/reorder')
  @ResponseMessage('Gallery images reordered successfully.')
  @ApiOperation({
    summary: 'Reorder business gallery images and atomically assign single isCover=true',
  })
  @ApiOkResponse({ description: 'Reordered gallery images.' })
  @ApiBadRequestResponse({ type: ApiValidationErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async reorderImages(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ReorderBusinessImagesDto,
  ): Promise<BusinessImageDto[]> {
    return this.businessesService.reorderGalleryImages(user.id, dto);
  }

  @Delete('images/:imageId')
  @ResponseMessage('Gallery image deleted successfully.')
  @ApiOperation({
    summary: 'Delete business gallery image (auto-promotes next cover image if cover deleted)',
  })
  @ApiOkResponse({ description: 'Image deleted and replacement cover ID returned if applicable.' })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  async deleteImage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('imageId', ParseUUIDPipe) imageId: string,
  ): Promise<{ deletedImageId: string; promotedCoverImageId: string | null }> {
    return this.businessesService.deleteGalleryImage(user.id, imageId);
  }
}
