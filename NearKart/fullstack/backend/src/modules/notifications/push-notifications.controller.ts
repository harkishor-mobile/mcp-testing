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
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../common/decorators/current-user.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { ApiErrorResponseDto } from '../../common/dto/api-response.dto';
import {
  DeviceTokenSummaryDto,
  PushNotificationStatusDto,
  RegisterDeviceTokenDto,
  RemoveDeviceTokenDto,
  UpdatePushPreferenceDto,
} from './push-notifications.dto';
import { PushNotificationsService } from './push-notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth('bearerAuth')
@Controller('notifications')
export class PushNotificationsController {
  constructor(private readonly pushService: PushNotificationsService) {}

  @Post('devices')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ResponseMessage('Device notification token registered.')
  @ApiOperation({
    summary:
      'Register or refresh an FCM device token for the authenticated user (WEB, ANDROID, IOS)',
  })
  @ApiOkResponse({ type: DeviceTokenSummaryDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  async registerDevice(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RegisterDeviceTokenDto,
    @Req() req: Request,
  ): Promise<DeviceTokenSummaryDto> {
    const userAgent =
      typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined;
    return this.pushService.registerDeviceToken(user.id, dto, userAgent);
  }

  @Delete('devices')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ResponseMessage('Device notification token removed.')
  @ApiOperation({
    summary: 'Deactivate an FCM device token owned by the authenticated user (e.g. on logout)',
  })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  async removeDevice(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RemoveDeviceTokenDto,
  ): Promise<{ removed: boolean }> {
    return this.pushService.removeDeviceToken(user.id, dto.token);
  }

  @Delete('devices/:id')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ResponseMessage('Device notification token removed.')
  @ApiOperation({
    summary: 'Deactivate one registered device token by ID (strictly scoped to caller)',
  })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  async removeDeviceById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ removed: boolean }> {
    return this.pushService.removeDeviceTokenById(user.id, id);
  }

  @Get('status')
  @ResponseMessage('Notification status retrieved.')
  @ApiOperation({
    summary: 'Retrieve push preference, FCM availability, and safe active device summaries',
  })
  @ApiOkResponse({ type: PushNotificationStatusDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  async getStatus(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PushNotificationStatusDto> {
    return this.pushService.getNotificationStatus(user.id);
  }

  @Patch('preferences')
  @ResponseMessage('Notification preferences updated.')
  @ApiOperation({ summary: 'Enable or disable push notifications for the authenticated user' })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  async updatePreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdatePushPreferenceDto,
  ): Promise<{ pushNotificationsEnabled: boolean }> {
    return this.pushService.updatePushPreference(user.id, dto.pushNotificationsEnabled);
  }
}
