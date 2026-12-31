import { Body, Controller, Get, Patch } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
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
import { UsersService } from './users.service';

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
}
