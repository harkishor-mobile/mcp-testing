import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthTokenType, UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import type { CookieOptions, Request, Response } from 'express';
import type { ValidatedEnv } from '../../config/env.validation';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ACCESS_COOKIE_NAME,
  BCRYPT_COST,
  EMAIL_OTP_MAX_ATTEMPTS,
  EMAIL_OTP_TTL_MINUTES,
  PASSWORD_RESET_TTL_MINUTES,
  REFRESH_COOKIE_NAME,
  REFRESH_COOKIE_PATH,
} from './auth.constants';
import {
  generateEmailOtp,
  generateOpaqueToken,
  hashEmailOtp,
  hashPasswordResetToken,
  hashRefreshToken,
  parseDurationToMs,
  safeTimingEqualHex,
} from './auth.crypto';
import type {
  AuthMessageResponseDto,
  AuthUserResponseDto,
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from './auth.dto';
import { AuthMailService } from './auth-mail.service';

interface RequestMeta {
  userAgent?: string;
  ipAddress?: string;
}

@Injectable()
export class AuthService {
  private readonly accessExpiresIn: string;
  private readonly accessTtlMs: number;
  private readonly refreshTtlMs: number;
  private readonly cookieSecure: boolean;
  private readonly cookieDomain?: string;
  private readonly jwtSecret: string;
  private readonly nodeEnv: ValidatedEnv['NODE_ENV'];

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService<ValidatedEnv, true>,
    private readonly authMailService: AuthMailService,
  ) {
    this.accessExpiresIn = this.configService.get('JWT_ACCESS_EXPIRES_IN', { infer: true });
    this.accessTtlMs = parseDurationToMs(this.accessExpiresIn);
    const refreshDays = this.configService.get('REFRESH_TOKEN_EXPIRES_DAYS', { infer: true });
    this.refreshTtlMs = refreshDays * 24 * 60 * 60 * 1000;
    this.cookieSecure = this.configService.get('COOKIE_SECURE', { infer: true });
    this.cookieDomain = this.configService.get('COOKIE_DOMAIN', { infer: true });
    this.nodeEnv = this.configService.get('NODE_ENV', { infer: true });
    const secret = this.configService.get('JWT_SECRET', { infer: true });
    this.jwtSecret = secret && secret.length > 0 ? secret : 'test-only-jwt-secret-change-in-env';
  }

  async register(
    dto: RegisterDto,
    req: Request,
    res: Response,
  ): Promise<AuthUserResponseDto> {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_COST);
    const role: UserRole =
      dto.role === 'BUSINESS_OWNER' ? UserRole.BUSINESS_OWNER : UserRole.CUSTOMER;

    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
        role,
        emailVerified: false,
        isActive: true,
      },
      include: { business: { select: { id: true } } },
    });

    await this.issueSessionCookies(user.id, user.email, user.role, req, res);
    await this.createAndSendVerificationOtp(user.id, user.email, user.firstName);

    return this.toAuthUserDto(user);
  }

  async login(
    dto: LoginDto,
    req: Request,
    res: Response,
  ): Promise<AuthUserResponseDto> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { business: { select: { id: true } } },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const passwordMatches = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Account is inactive or disabled.');
    }

    await this.issueSessionCookies(user.id, user.email, user.role, req, res);
    return this.toAuthUserDto(user);
  }

  /**
   * Rotating refresh flow (ADR-06):
   * Presenting an already-rotated or revoked token triggers immediate
   * revocation of the entire session family.
   */
  async refresh(req: Request, res: Response): Promise<AuthMessageResponseDto> {
    const rawRefresh = this.extractRefreshCookie(req);
    if (!rawRefresh) {
      this.clearAuthCookies(res);
      throw new UnauthorizedException('Refresh token is missing.');
    }

    const tokenHash = hashRefreshToken(rawRefresh);
    const meta = this.extractRequestMeta(req);
    const now = new Date();

    const rotation = await this.prisma.$transaction(async (tx) => {
      const session = await tx.refreshSession.findUnique({
        where: { tokenHash },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              role: true,
              isActive: true,
            },
          },
        },
      });

      if (!session) {
        return { kind: 'missing' as const };
      }

      if (session.revokedAt !== null || session.replacedBySessionId !== null) {
        await tx.refreshSession.updateMany({
          where: { familyId: session.familyId, revokedAt: null },
          data: { revokedAt: now, revokedReason: 'TOKEN_REUSE_DETECTED' },
        });
        return { kind: 'reused' as const };
      }

      if (session.expiresAt <= now) {
        await tx.refreshSession.update({
          where: { id: session.id },
          data: { revokedAt: now, revokedReason: 'EXPIRED' },
        });
        return { kind: 'expired' as const };
      }

      if (!session.user.isActive) {
        await tx.refreshSession.updateMany({
          where: { userId: session.userId, revokedAt: null },
          data: { revokedAt: now, revokedReason: 'ACCOUNT_DEACTIVATED' },
        });
        return { kind: 'inactive' as const };
      }

      const nextRawToken = generateOpaqueToken(32);
      const nextTokenHash = hashRefreshToken(nextRawToken);
      const nextExpiresAt = new Date(now.getTime() + this.refreshTtlMs);

      const nextSession = await tx.refreshSession.create({
        data: {
          userId: session.userId,
          familyId: session.familyId,
          tokenHash: nextTokenHash,
          expiresAt: nextExpiresAt,
          userAgent: meta.userAgent,
          ipAddress: meta.ipAddress,
        },
      });

      await tx.refreshSession.update({
        where: { id: session.id },
        data: { replacedBySessionId: nextSession.id },
      });

      return {
        kind: 'rotated' as const,
        user: session.user,
        nextRawToken,
      };
    });

    if (rotation.kind !== 'rotated') {
      this.clearAuthCookies(res);
      if (rotation.kind === 'reused') {
        throw new UnauthorizedException('Refresh token reuse detected; session revoked.');
      }
      if (rotation.kind === 'inactive') {
        throw new UnauthorizedException('Account is inactive or disabled.');
      }
      throw new UnauthorizedException('Invalid or expired refresh token.');
    }

    const accessToken = await this.signAccessToken(
      rotation.user.id,
      rotation.user.email,
      rotation.user.role,
    );
    this.setAuthCookies(res, accessToken, rotation.nextRawToken);

    return { message: 'Session refreshed.' };
  }

  /**
   * @Public() logout (NEW-4): succeeds even when nk_access (15m) is expired.
   * Revokes current refresh family when nk_refresh is present and clears cookies.
   */
  async logout(req: Request, res: Response): Promise<AuthMessageResponseDto> {
    const rawRefresh = this.extractRefreshCookie(req);
    if (rawRefresh) {
      const tokenHash = hashRefreshToken(rawRefresh);
      const session = await this.prisma.refreshSession.findUnique({
        where: { tokenHash },
        select: { familyId: true },
      });
      if (session) {
        await this.prisma.refreshSession.updateMany({
          where: { familyId: session.familyId, revokedAt: null },
          data: { revokedAt: new Date(), revokedReason: 'USER_LOGOUT' },
        });
      }
    }

    this.clearAuthCookies(res);
    return { message: 'Signed out.' };
  }

  async logoutAll(userId: string, res: Response): Promise<AuthMessageResponseDto> {
    await this.prisma.refreshSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: 'LOGOUT_ALL' },
    });
    this.clearAuthCookies(res);
    return { message: 'Signed out of all sessions.' };
  }

  async verifyEmail(dto: VerifyEmailDto): Promise<AuthMessageResponseDto> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, emailVerified: true },
    });

    if (!user) {
      throw new BadRequestException('Invalid verification code.');
    }

    if (user.emailVerified) {
      return { message: 'Email is already verified.' };
    }

    const now = new Date();
    const token = await this.prisma.authToken.findFirst({
      where: {
        userId: user.id,
        type: AuthTokenType.EMAIL_VERIFICATION,
        usedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!token || token.expiresAt <= now) {
      throw new BadRequestException('Verification code is invalid or expired.');
    }

    if (token.attempts >= EMAIL_OTP_MAX_ATTEMPTS) {
      throw new BadRequestException('Too many invalid attempts. Please request a new code.');
    }

    const expectedHash = hashEmailOtp(user.id, dto.otp);
    if (!safeTimingEqualHex(expectedHash, token.tokenHash)) {
      const nextAttempts = token.attempts + 1;
      await this.prisma.authToken.update({
        where: { id: token.id },
        data: {
          attempts: nextAttempts,
          usedAt: nextAttempts >= EMAIL_OTP_MAX_ATTEMPTS ? now : null,
        },
      });
      throw new BadRequestException(
        nextAttempts >= EMAIL_OTP_MAX_ATTEMPTS
          ? 'Too many invalid attempts. Please request a new code.'
          : 'Invalid verification code.',
      );
    }

    await this.prisma.$transaction([
      this.prisma.authToken.updateMany({
        where: {
          userId: user.id,
          type: AuthTokenType.EMAIL_VERIFICATION,
          usedAt: null,
        },
        data: { usedAt: now },
      }),
      this.prisma.user.update({
        where: { id: user.id },
        data: { emailVerified: true },
      }),
    ]);

    return { message: 'Email verified successfully.' };
  }

  async resendVerification(userId: string): Promise<AuthMessageResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, firstName: true, emailVerified: true },
    });
    if (!user) {
      throw new UnauthorizedException('User not found.');
    }
    if (user.emailVerified) {
      return { message: 'Email is already verified.' };
    }

    await this.createAndSendVerificationOtp(user.id, user.email, user.firstName);
    return { message: 'Verification code sent.' };
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<AuthMessageResponseDto> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, firstName: true, isActive: true },
    });

    if (user && user.isActive) {
      const now = new Date();
      const rawToken = generateOpaqueToken(32);
      const tokenHash = hashPasswordResetToken(rawToken);
      const expiresAt = new Date(now.getTime() + PASSWORD_RESET_TTL_MINUTES * 60 * 1000);

      await this.prisma.authToken.updateMany({
        where: {
          userId: user.id,
          type: AuthTokenType.PASSWORD_RESET,
          usedAt: null,
        },
        data: { usedAt: now },
      });

      const created = await this.prisma.authToken.create({
        data: {
          userId: user.id,
          type: AuthTokenType.PASSWORD_RESET,
          tokenHash,
          expiresAt,
        },
      });

      await this.authMailService.sendPasswordResetLink({
        userId: user.id,
        email: user.email,
        firstName: user.firstName,
        rawToken,
        tokenId: created.id,
      });
    }

    // Always return identical generic message to prevent email enumeration.
    return {
      message: 'If an active account matches that email, a password reset link has been sent.',
    };
  }

  async resetPassword(
    dto: ResetPasswordDto,
    res: Response,
  ): Promise<AuthMessageResponseDto> {
    const now = new Date();
    const tokenHash = hashPasswordResetToken(dto.token);

    const token = await this.prisma.authToken.findUnique({
      where: { tokenHash },
      include: { user: { select: { id: true, isActive: true } } },
    });

    if (
      !token ||
      token.type !== AuthTokenType.PASSWORD_RESET ||
      token.usedAt !== null ||
      token.expiresAt <= now ||
      !token.user.isActive
    ) {
      throw new BadRequestException('Password reset token is invalid or expired.');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_COST);

    await this.prisma.$transaction([
      this.prisma.authToken.update({
        where: { id: token.id },
        data: { usedAt: now },
      }),
      this.prisma.user.update({
        where: { id: token.userId },
        data: {
          passwordHash,
          passwordChangedAt: now,
        },
      }),
      this.prisma.refreshSession.updateMany({
        where: { userId: token.userId, revokedAt: null },
        data: { revokedAt: now, revokedReason: 'PASSWORD_RESET' },
      }),
    ]);

    this.clearAuthCookies(res);
    return { message: 'Password reset successfully. Please sign in.' };
  }

  /**
   * Change password (NEW-4):
   * - Preserves the current device by rotating its refresh family & reissuing cookies.
   * - Revokes all other refresh session families.
   * - If no nk_refresh cookie is present (e.g., Bearer API test), revokes all sessions.
   */
  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
    req: Request,
    res: Response,
  ): Promise<AuthMessageResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, role: true, passwordHash: true, isActive: true },
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Account is inactive or unavailable.');
    }

    const currentMatches = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!currentMatches) {
      throw new BadRequestException('Current password is incorrect.');
    }

    const newPasswordHash = await bcrypt.hash(dto.newPassword, BCRYPT_COST);
    const now = new Date();
    const rawRefresh = this.extractRefreshCookie(req);
    const meta = this.extractRequestMeta(req);

    const outcome = await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          passwordHash: newPasswordHash,
          passwordChangedAt: now,
        },
      });

      if (!rawRefresh) {
        await tx.refreshSession.updateMany({
          where: { userId: user.id, revokedAt: null },
          data: { revokedAt: now, revokedReason: 'PASSWORD_CHANGED' },
        });
        return { keepCurrent: false as const };
      }

      const tokenHash = hashRefreshToken(rawRefresh);
      const currentSession = await tx.refreshSession.findUnique({
        where: { tokenHash },
        select: { id: true, userId: true, familyId: true, revokedAt: true },
      });

      if (!currentSession || currentSession.userId !== user.id || currentSession.revokedAt) {
        await tx.refreshSession.updateMany({
          where: { userId: user.id, revokedAt: null },
          data: { revokedAt: now, revokedReason: 'PASSWORD_CHANGED' },
        });
        return { keepCurrent: false as const };
      }

      // Revoke every other device/session family.
      await tx.refreshSession.updateMany({
        where: {
          userId: user.id,
          familyId: { not: currentSession.familyId },
          revokedAt: null,
        },
        data: { revokedAt: now, revokedReason: 'PASSWORD_CHANGED_OTHER_SESSIONS' },
      });

      // Rotate the current device's refresh token.
      const nextRawToken = generateOpaqueToken(32);
      const nextSession = await tx.refreshSession.create({
        data: {
          userId: user.id,
          familyId: currentSession.familyId,
          tokenHash: hashRefreshToken(nextRawToken),
          expiresAt: new Date(now.getTime() + this.refreshTtlMs),
          userAgent: meta.userAgent,
          ipAddress: meta.ipAddress,
        },
      });

      await tx.refreshSession.update({
        where: { id: currentSession.id },
        data: { replacedBySessionId: nextSession.id },
      });

      return { keepCurrent: true as const, nextRawToken };
    });

    if (outcome.keepCurrent) {
      const accessToken = await this.signAccessToken(user.id, user.email, user.role);
      this.setAuthCookies(res, accessToken, outcome.nextRawToken);
      return { message: 'Password updated. All other sessions have been signed out.' };
    }

    this.clearAuthCookies(res);
    return { message: 'Password updated. Please sign in again.' };
  }

  async getMe(userId: string): Promise<AuthUserResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { business: { select: { id: true } } },
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Account is inactive or unavailable.');
    }
    return this.toAuthUserDto(user);
  }

  async revokeAllUserSessions(userId: string, reason: string): Promise<void> {
    await this.prisma.refreshSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
  }

  private async createAndSendVerificationOtp(
    userId: string,
    email: string,
    firstName: string,
  ): Promise<void> {
    const now = new Date();
    const otp = generateEmailOtp(this.nodeEnv);
    const tokenHash = hashEmailOtp(userId, otp);
    const expiresAt = new Date(now.getTime() + EMAIL_OTP_TTL_MINUTES * 60 * 1000);

    await this.prisma.authToken.updateMany({
      where: {
        userId,
        type: AuthTokenType.EMAIL_VERIFICATION,
        usedAt: null,
      },
      data: { usedAt: now },
    });

    const created = await this.prisma.authToken.create({
      data: {
        userId,
        type: AuthTokenType.EMAIL_VERIFICATION,
        tokenHash,
        attempts: 0,
        expiresAt,
      },
    });

    await this.authMailService.sendEmailVerificationOtp({
      userId,
      email,
      firstName,
      otp,
      tokenId: created.id,
    });
  }

  private async issueSessionCookies(
    userId: string,
    email: string,
    role: UserRole,
    req: Request,
    res: Response,
  ): Promise<void> {
    const rawRefresh = generateOpaqueToken(32);
    const familyId = randomUUID();
    const meta = this.extractRequestMeta(req);

    await this.prisma.refreshSession.create({
      data: {
        userId,
        familyId,
        tokenHash: hashRefreshToken(rawRefresh),
        expiresAt: new Date(Date.now() + this.refreshTtlMs),
        userAgent: meta.userAgent,
        ipAddress: meta.ipAddress,
      },
    });

    const accessToken = await this.signAccessToken(userId, email, role);
    this.setAuthCookies(res, accessToken, rawRefresh);
  }

  private async signAccessToken(
    userId: string,
    email: string,
    role: UserRole,
  ): Promise<string> {
    const expiresInSeconds = Math.floor(this.accessTtlMs / 1000);
    return this.jwtService.signAsync(
      { sub: userId, email, role },
      { secret: this.jwtSecret, expiresIn: expiresInSeconds },
    );
  }

  private setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
    const shared: CookieOptions = {
      httpOnly: true,
      secure: this.cookieSecure,
      sameSite: 'lax',
      ...(this.cookieDomain ? { domain: this.cookieDomain } : {}),
    };

    res.cookie(ACCESS_COOKIE_NAME, accessToken, {
      ...shared,
      path: '/',
      maxAge: this.accessTtlMs,
    });
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
      ...shared,
      path: REFRESH_COOKIE_PATH,
      maxAge: this.refreshTtlMs,
    });
  }

  private clearAuthCookies(res: Response): void {
    const shared: CookieOptions = {
      httpOnly: true,
      secure: this.cookieSecure,
      sameSite: 'lax',
      ...(this.cookieDomain ? { domain: this.cookieDomain } : {}),
    };

    res.clearCookie(ACCESS_COOKIE_NAME, { ...shared, path: '/' });
    res.clearCookie(REFRESH_COOKIE_NAME, { ...shared, path: REFRESH_COOKIE_PATH });
  }

  private extractRefreshCookie(req: Request): string | null {
    const cookies = (req.cookies ?? {}) as Record<string, unknown>;
    const token = cookies[REFRESH_COOKIE_NAME];
    return typeof token === 'string' && token.trim().length > 0 ? token.trim() : null;
  }

  private extractRequestMeta(req: Request): RequestMeta {
    const userAgent =
      typeof req.headers['user-agent'] === 'string'
        ? req.headers['user-agent'].slice(0, 512)
        : undefined;
    const ipAddress = typeof req.ip === 'string' ? req.ip.slice(0, 64) : undefined;
    return { userAgent, ipAddress };
  }

  private toAuthUserDto(user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    phone: string | null;
    role: UserRole;
    avatarUrl: string | null;
    emailVerified: boolean;
    createdAt: Date;
    business: { id: string } | null;
  }): AuthUserResponseDto {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      role: user.role,
      avatarUrl: user.avatarUrl,
      emailVerified: user.emailVerified,
      hasBusiness: user.business !== null,
      createdAt: user.createdAt,
    };
  }
}
