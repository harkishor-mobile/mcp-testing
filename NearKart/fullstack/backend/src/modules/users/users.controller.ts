import {
  Body,
  Controller,
  Delete,
  Get,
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
  ApiConsumes,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../common/decorators/current-user.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import {
  ApiErrorResponseDto,
  ApiValidationErrorResponseDto,
} from '../../common/dto/api-response.dto';
import { AuthUserResponseDto } from '../auth/auth.dto';
import { UpdateProfileDto } from './users.dto';
import { UsersService, type UploadedFilePayload } from './users.service';

const MAX_AVATAR_BYTES = 4_194_304; // 4 MB standard (NEW-9)

@ApiTags('Users')
@ApiBearerAuth('bearerAuth')
@ApiExtraModels(AuthUserResponseDto)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ResponseMessage('User profile retrieved successfully.')
  @ApiOperation({ summary: 'Get authenticated user profile' })
  @ApiOkResponse({
    schema: {
      properties: {
        success: { type: 'boolean', example: true },
        message: { type: 'string', example: 'User profile retrieved successfully.' },
        status: { type: 'number', example: 200 },
        data: { $ref: getSchemaPath(AuthUserResponseDto) },
        timestamp: { type: 'string', example: '2026-12-31T10:00:00.000Z' },
      },
    },
  })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  async getMe(@CurrentUser() user: AuthenticatedUser): Promise<AuthUserResponseDto> {
    return this.usersService.getMyProfile(user.id);
  }

  @Patch('me')
  @ResponseMessage('Profile updated successfully.')
  @ApiOperation({ summary: 'Update authenticated user profile (name, phone)' })
  @ApiOkResponse({
    schema: {
      properties: {
        success: { type: 'boolean', example: true },
        message: { type: 'string', example: 'Profile updated successfully.' },
        status: { type: 'number', example: 200 },
        data: { $ref: getSchemaPath(AuthUserResponseDto) },
        timestamp: { type: 'string', example: '2026-12-31T10:00:00.000Z' },
      },
    },
  })
  @ApiBadRequestResponse({ type: ApiValidationErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  async updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<AuthUserResponseDto> {
    return this.usersService.updateMyProfile(user.id, dto);
  }

  @Post('me/avatar')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: MAX_AVATAR_BYTES,
        files: 1,
      },
    }),
  )
  @ResponseMessage('Avatar uploaded successfully.')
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
  @ApiOperation({
    summary: 'Upload or replace authenticated user avatar (Cloudinary, 512x512 f_auto/q_auto)',
  })
  @ApiCreatedResponse({
    schema: {
      properties: {
        success: { type: 'boolean', example: true },
        message: { type: 'string', example: 'Avatar uploaded successfully.' },
        status: { type: 'number', example: 201 },
        data: { $ref: getSchemaPath(AuthUserResponseDto) },
        timestamp: { type: 'string', example: '2026-12-31T10:00:00.000Z' },
      },
    },
  })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto })
  @ApiPayloadTooLargeResponse({ type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  async uploadAvatar(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: UploadedFilePayload | undefined,
  ): Promise<AuthUserResponseDto> {
    return this.usersService.uploadMyAvatar(user.id, file);
  }

  @Delete('me/avatar')
  @ResponseMessage('Avatar removed successfully.')
  @ApiOperation({ summary: 'Remove authenticated user avatar from profile and Cloudinary' })
  @ApiOkResponse({
    schema: {
      properties: {
        success: { type: 'boolean', example: true },
        message: { type: 'string', example: 'Avatar removed successfully.' },
        status: { type: 'number', example: 200 },
        data: { $ref: getSchemaPath(AuthUserResponseDto) },
        timestamp: { type: 'string', example: '2026-12-31T10:00:00.000Z' },
      },
    },
  })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  async deleteAvatar(@CurrentUser() user: AuthenticatedUser): Promise<AuthUserResponseDto> {
    return this.usersService.deleteMyAvatar(user.id);
  }
}
