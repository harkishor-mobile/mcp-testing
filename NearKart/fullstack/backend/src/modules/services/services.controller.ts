import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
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
  type PaginatedData,
} from '../../common/dto/api-response.dto';
import type { UploadedFileInput } from '../businesses/businesses.service';
import {
  CreateServiceDto,
  ListOwnerServicesQueryDto,
  ReorderServicesDto,
  UpdateServiceDto,
  type ServiceResponseDto,
} from './services.dto';
import { ServicesService, type ServiceMutationResult } from './services.service';

const MAX_IMAGE_BYTES = 4_194_304; // 4 MB standard (NEW-9)

@ApiTags('Owner - Services')
@ApiBearerAuth('bearerAuth')
@Roles(UserRole.BUSINESS_OWNER)
@Controller('owner/services')
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  @Get()
  @ResponseMessage('Services retrieved successfully.')
  @ApiOperation({
    summary:
      'List owner services with pagination, search, category/active filters, and allowlisted sorting',
  })
  @ApiOkResponse({ description: 'Paginated owner services (data: { items, page, limit, total, totalPages }).' })
  @ApiBadRequestResponse({ type: ApiValidationErrorResponseDto })
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListOwnerServicesQueryDto,
  ): Promise<PaginatedData<ServiceResponseDto>> {
    return this.servicesService.listOwnerServices(user.id, query);
  }

  @Post()
  @ResponseMessage('Service created successfully.')
  @ApiOperation({ summary: 'Create a new service (priceCents >= 50, durationMinutes 15-480)' })
  @ApiCreatedResponse({ description: 'Created service.' })
  @ApiBadRequestResponse({ type: ApiValidationErrorResponseDto })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateServiceDto,
  ): Promise<ServiceResponseDto> {
    return this.servicesService.createService(user.id, dto);
  }

  // Must be declared BEFORE PATCH :serviceId so "reorder" is not treated as a UUID param.
  @Patch('reorder')
  @ResponseMessage('Services reordered successfully.')
  @ApiOperation({ summary: 'Reorder owner business services' })
  @ApiOkResponse({ description: 'Reordered services.' })
  @ApiBadRequestResponse({ type: ApiValidationErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async reorder(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ReorderServicesDto,
  ): Promise<ServiceResponseDto[]> {
    return this.servicesService.reorderServices(user.id, dto);
  }

  @Patch(':serviceId')
  @ResponseMessage('Service updated successfully.')
  @ApiOperation({
    summary:
      'Update service fields (auto-pauses ACTIVE business if last active service is disabled)',
  })
  @ApiOkResponse({ description: 'Updated service with optional auto-pause warning.' })
  @ApiBadRequestResponse({ type: ApiValidationErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('serviceId', ParseUUIDPipe) serviceId: string,
    @Body() dto: UpdateServiceDto,
  ): Promise<ServiceMutationResult> {
    return this.servicesService.updateService(user.id, serviceId, dto);
  }

  @Post(':serviceId/image')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
    }),
  )
  @ResponseMessage('Service image uploaded successfully.')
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
      },
    },
  })
  @ApiOperation({ summary: 'Upload or replace optional service image (Cloudinary, f_auto/q_auto)' })
  @ApiCreatedResponse({ description: 'Updated service with optimized image URL.' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiPayloadTooLargeResponse({ type: ApiErrorResponseDto })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async uploadImage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('serviceId', ParseUUIDPipe) serviceId: string,
    @UploadedFile() file: UploadedFileInput | undefined,
  ): Promise<ServiceResponseDto> {
    return this.servicesService.uploadServiceImage(user.id, serviceId, file);
  }

  @Delete(':serviceId/image')
  @ResponseMessage('Service image deleted successfully.')
  @ApiOperation({ summary: 'Delete optional service image from DB and Cloudinary' })
  @ApiOkResponse({ description: 'Updated service without image.' })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  async deleteImage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('serviceId', ParseUUIDPipe) serviceId: string,
  ): Promise<ServiceResponseDto> {
    return this.servicesService.deleteServiceImage(user.id, serviceId);
  }

  @Delete(':serviceId')
  @ResponseMessage('Service deactivated successfully.')
  @ApiOperation({
    summary:
      'Soft-deactivate service (auto-pauses ACTIVE business if this was the last active service)',
  })
  @ApiOkResponse({ description: 'Deactivated service with optional businessAutoPaused warning.' })
  @ApiForbiddenResponse({ type: ApiErrorResponseDto })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  async deactivate(
    @CurrentUser() user: AuthenticatedUser,
    @Param('serviceId', ParseUUIDPipe) serviceId: string,
  ): Promise<ServiceMutationResult> {
    return this.servicesService.deactivateService(user.id, serviceId);
  }
}
