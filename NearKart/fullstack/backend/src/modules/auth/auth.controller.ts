import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import {
  AuthMessageResponseDto,
  AuthUserResponseDto,
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from './auth.dto';
import { AuthService } from './auth.service';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('register')
  @ApiOperation({ summary: 'Register a CUSTOMER or BUSINESS_OWNER account' })
  @ApiCreatedResponse({ type: AuthUserResponseDto })
  @ApiConflictResponse({ description: 'Email already exists' })
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthUserResponseDto> {
    return this.authService.register(dto, req, res);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('login')
  @ApiOperation({ summary: 'Sign in and issue HttpOnly access + refresh cookies' })
  @ApiOkResponse({ type: AuthUserResponseDto })
  @ApiUnauthorizedResponse({ description: 'Invalid credentials or inactive account' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthUserResponseDto> {
    return this.authService.login(dto, req, res);
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  @ApiOperation({ summary: 'Rotate refresh cookie and issue new access JWT' })
  @ApiOkResponse({ type: AuthMessageResponseDto })
  @ApiUnauthorizedResponse({ description: 'Invalid, expired, or reused refresh token' })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthMessageResponseDto> {
    return this.authService.refresh(req, res);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('logout')
  @ApiOperation({ summary: 'Sign out current session (works even when access JWT is expired)' })
  @ApiOkResponse({ type: AuthMessageResponseDto })
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthMessageResponseDto> {
    return this.authService.logout(req, res);
  }

  @HttpCode(HttpStatus.OK)
  @Post('logout-all')
  @ApiCookieAuth('nk_access')
  @ApiOperation({ summary: 'Revoke all active refresh sessions for the current user' })
  @ApiOkResponse({ type: AuthMessageResponseDto })
  async logoutAll(
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthMessageResponseDto> {
    return this.authService.logoutAll(user.id, res);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('verify-email')
  @ApiOperation({ summary: 'Verify email address using 6-digit single-use OTP' })
  @ApiOkResponse({ type: AuthMessageResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid, expired, or locked OTP' })
  async verifyEmail(@Body() dto: VerifyEmailDto): Promise<AuthMessageResponseDto> {
    return this.authService.verifyEmail(dto);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('resend-verification')
  @ApiCookieAuth('nk_access')
  @ApiOperation({ summary: 'Resend 6-digit email verification OTP' })
  @ApiOkResponse({ type: AuthMessageResponseDto })
  async resendVerification(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AuthMessageResponseDto> {
    return this.authService.resendVerification(user.id);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('forgot-password')
  @ApiOperation({ summary: 'Request password reset link (non-enumerating)' })
  @ApiOkResponse({ type: AuthMessageResponseDto })
  async forgotPassword(@Body() dto: ForgotPasswordDto): Promise<AuthMessageResponseDto> {
    return this.authService.forgotPassword(dto);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('reset-password')
  @ApiOperation({ summary: 'Reset password using single-use token and revoke all sessions' })
  @ApiOkResponse({ type: AuthMessageResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid or expired reset token' })
  async resetPassword(
    @Body() dto: ResetPasswordDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthMessageResponseDto> {
    return this.authService.resetPassword(dto, res);
  }

  @HttpCode(HttpStatus.OK)
  @Post('change-password')
  @ApiCookieAuth('nk_access')
  @ApiOperation({ summary: 'Change password; keeps current device rotated and revokes others' })
  @ApiOkResponse({ type: AuthMessageResponseDto })
  @ApiBadRequestResponse({ description: 'Current password incorrect' })
  async changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthMessageResponseDto> {
    return this.authService.changePassword(user.id, dto, req, res);
  }

  @Get('me')
  @ApiCookieAuth('nk_access')
  @ApiOperation({ summary: 'Get currently authenticated user profile' })
  @ApiOkResponse({ type: AuthUserResponseDto })
  async getMe(@CurrentUser() user: AuthenticatedUser): Promise<AuthUserResponseDto> {
    return this.authService.getMe(user.id);
  }
}
