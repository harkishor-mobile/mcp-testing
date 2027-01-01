import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import {
  ApiErrorResponseDto,
  ApiValidationErrorResponseDto,
} from '../../common/dto/api-response.dto';
import {
  AuthSessionResponseDto,
  AuthUserResponseDto,
  ChangePasswordDto,
  ChangePasswordResponseDto,
  ForgotPasswordDto,
  LoginDto,
  LogoutDto,
  RefreshTokenDto,
  RegisterDto,
  ResetPasswordDto,
  TokenPairResponseDto,
  VerifyEmailDto,
  VerifyResetOtpDto,
  VerifyResetOtpResponseDto,
} from './auth.dto';
import { AuthService } from './auth.service';

@ApiTags('Auth')
@ApiExtraModels(AuthSessionResponseDto, TokenPairResponseDto, AuthUserResponseDto)
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('register')
  @ResponseMessage('Registration successful.')
  @ApiOperation({
    summary: 'Register a CUSTOMER or BUSINESS_OWNER account (returns JSON token pair)',
  })
  @ApiCreatedResponse({
    schema: {
      properties: {
        success: { type: 'boolean', example: true },
        message: { type: 'string', example: 'Registration successful.' },
        status: { type: 'number', example: 201 },
        data: { $ref: getSchemaPath(AuthSessionResponseDto) },
        timestamp: { type: 'string', example: '2026-12-31T10:00:00.000Z' },
      },
    },
  })
  @ApiBadRequestResponse({ type: ApiValidationErrorResponseDto })
  @ApiConflictResponse({ type: ApiErrorResponseDto, description: 'Email already exists' })
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
  ): Promise<AuthSessionResponseDto> {
    return this.authService.register(dto, req);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('login')
  @ResponseMessage('Login successful.')
  @ApiOperation({
    summary: 'Sign in and return access JWT + opaque refresh token in JSON (no cookies)',
  })
  @ApiOkResponse({
    schema: {
      properties: {
        success: { type: 'boolean', example: true },
        message: { type: 'string', example: 'Login successful.' },
        status: { type: 'number', example: 200 },
        data: { $ref: getSchemaPath(AuthSessionResponseDto) },
        timestamp: { type: 'string', example: '2026-12-31T10:00:00.000Z' },
      },
    },
  })
  @ApiBadRequestResponse({ type: ApiValidationErrorResponseDto })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto, description: 'Invalid credentials or inactive account' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
  ): Promise<AuthSessionResponseDto> {
    return this.authService.login(dto, req);
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  @ResponseMessage('Token refreshed successfully.')
  @ApiOperation({
    summary: 'Rotate opaque refresh token from JSON body and issue a new token pair',
  })
  @ApiOkResponse({
    schema: {
      properties: {
        success: { type: 'boolean', example: true },
        message: { type: 'string', example: 'Token refreshed successfully.' },
        status: { type: 'number', example: 200 },
        data: { $ref: getSchemaPath(TokenPairResponseDto) },
        timestamp: { type: 'string', example: '2026-12-31T10:00:00.000Z' },
      },
    },
  })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto, description: 'Invalid, expired, or reused refresh token' })
  async refresh(
    @Body() dto: RefreshTokenDto,
    @Req() req: Request,
  ): Promise<TokenPairResponseDto> {
    return this.authService.refresh(dto, req);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('logout')
  @ResponseMessage('Signed out successfully.')
  @ApiOperation({
    summary: 'Revoke session family using JSON refreshToken (works even when access JWT expired)',
  })
  @ApiOkResponse({ description: 'Session revoked idempotently.' })
  async logout(@Body() dto: LogoutDto): Promise<Record<string, never>> {
    return this.authService.logout(dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('logout-all')
  @ApiBearerAuth('bearerAuth')
  @ResponseMessage('Signed out of all sessions.')
  @ApiOperation({ summary: 'Revoke all active refresh sessions for the current user' })
  @ApiOkResponse({ description: 'All active refresh sessions revoked.' })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  async logoutAll(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ sessionsRevoked: boolean }> {
    return this.authService.logoutAll(user.id);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('verify-email')
  @ResponseMessage('Email verified successfully.')
  @ApiOperation({ summary: 'Verify email address using 6-digit single-use OTP' })
  @ApiOkResponse({ description: 'Email verified.' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto, description: 'Invalid, expired, or locked OTP' })
  async verifyEmail(
    @Body() dto: VerifyEmailDto,
  ): Promise<{ emailVerified: boolean; alreadyVerified: boolean }> {
    return this.authService.verifyEmail(dto);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('resend-verification')
  @ApiBearerAuth('bearerAuth')
  @ResponseMessage('Verification code sent.')
  @ApiOperation({ summary: 'Resend 6-digit email verification OTP (60s cooldown enforced)' })
  @ApiOkResponse({ description: 'Verification code sent if not already verified.' })
  @ApiServiceUnavailableResponse({
    description:
      'Email delivery is temporarily unavailable (deferred) or the SMTP server did not accept the message.',
    type: ApiErrorResponseDto,
  })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  async resendVerification(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ sent: boolean }> {
    return this.authService.resendVerification(user.id);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('forgot-password')
  @ResponseMessage('If an active account matches that email, a 6-digit recovery code has been sent.')
  @ApiOperation({
    summary:
      'Request 6-digit password recovery OTP (no reset link/token emailed; non-enumerating; 503 when email delivery is deferred)',
  })
  @ApiOkResponse({ description: 'Generic non-enumerating acknowledgment.' })
  @ApiServiceUnavailableResponse({
    description: 'Password recovery via email is temporarily unavailable while outbound email delivery is deferred.',
    type: ApiErrorResponseDto,
  })
  async forgotPassword(@Body() dto: ForgotPasswordDto): Promise<Record<string, never>> {
    return this.authService.forgotPassword(dto);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('verify-reset-otp')
  @ResponseMessage('Recovery code verified. Please choose a new password.')
  @ApiOperation({
    summary:
      'Verify 6-digit password recovery OTP and receive a short-lived single-use reset authorization token',
  })
  @ApiOkResponse({ type: VerifyResetOtpResponseDto })
  @ApiBadRequestResponse({
    type: ApiErrorResponseDto,
    description: 'Invalid, expired, reused, or locked recovery code',
  })
  async verifyResetOtp(@Body() dto: VerifyResetOtpDto): Promise<VerifyResetOtpResponseDto> {
    return this.authService.verifyResetOtp(dto);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('reset-password')
  @ResponseMessage('Password reset successfully. Please sign in.')
  @ApiOperation({
    summary:
      'Reset password using short-lived authorization from /auth/verify-reset-otp and revoke all sessions',
  })
  @ApiOkResponse({ description: 'Password reset, all sessions revoked, and confirmation email sent.' })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto, description: 'Invalid or expired reset authorization' })
  async resetPassword(@Body() dto: ResetPasswordDto): Promise<{ sessionsRevoked: boolean }> {
    return this.authService.resetPassword(dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('change-password')
  @ApiBearerAuth('bearerAuth')
  @ResponseMessage('Password updated successfully.')
  @ApiOperation({
    summary:
      'Change password; if matching refreshToken provided, rotates current session and revokes all other sessions',
  })
  @ApiOkResponse({ type: ChangePasswordResponseDto })
  @ApiBadRequestResponse({ type: ApiErrorResponseDto, description: 'Current password incorrect' })
  @ApiUnauthorizedResponse({ type: ApiErrorResponseDto })
  async changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
    @Req() req: Request,
  ): Promise<ChangePasswordResponseDto> {
    const result = await this.authService.changePassword(user.id, dto, req);
    return result.data;
  }

  @Get('me')
  @ApiBearerAuth('bearerAuth')
  @ResponseMessage('User profile retrieved successfully.')
  @ApiOperation({ summary: 'Get currently authenticated user profile' })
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
    return this.authService.getMe(user.id);
  }
}
