import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthTokenType, Prisma, UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import type { Request } from 'express';
import type { ValidatedEnv } from '../../config/env.validation';
import { PrismaService } from '../../prisma/prisma.service';
import {
  BCRYPT_COST,
  EMAIL_OTP_COOLDOWN_SECONDS,
  EMAIL_OTP_MAX_ATTEMPTS,
  EMAIL_OTP_TTL_MINUTES,
  PASSWORD_RECOVERY_OTP_TTL_MINUTES,
  PASSWORD_RESET_AUTH_TTL_MINUTES,
  TOKEN_TYPE_BEARER,
} from './auth.constants';
import {
  generateEmailOtpForUser,
  generateOpaqueToken,
  hashEmailOtp,
  hashPasswordRecoveryOtp,
  hashPasswordResetToken,
  hashRefreshToken,
  parseDurationToMs,
  safeTimingEqualHex,
} from './auth.crypto';
import type {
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
import type { SendEmailResult } from '../notifications/notifications.service';
import { AuthMailService } from './auth-mail.service';

interface RequestMeta {
  userAgent?: string;
  ipAddress?: string;
}

@Injectable()
export class AuthService {
  private readonly accessExpiresIn: string;
  private readonly accessTtlMs: number;
  private readonly accessExpiresInSeconds: number;
  private readonly refreshTtlMs: number;
  private readonly jwtSecret: string;
  private readonly otpHashSecret: string;
  private readonly otpCooldownMs: number;
  private readonly nodeEnv: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService<ValidatedEnv, true>,
    private readonly authMailService: AuthMailService,
  ) {
    this.accessExpiresIn = this.configService.get('JWT_ACCESS_EXPIRES_IN', { infer: true });
    this.accessTtlMs = parseDurationToMs(this.accessExpiresIn);
    this.accessExpiresInSeconds = Math.floor(this.accessTtlMs / 1000);
    const refreshDays = this.configService.get('REFRESH_TOKEN_EXPIRES_DAYS', { infer: true });
    this.refreshTtlMs = refreshDays * 24 * 60 * 60 * 1000;
    const nodeEnv = this.configService.get('NODE_ENV', { infer: true });
    this.nodeEnv = nodeEnv;
    const secret = this.configService.get('JWT_SECRET', { infer: true });
    this.jwtSecret = secret && secret.length > 0 ? secret : 'test-only-jwt-secret-change-in-env';
    const otpSecret = this.configService.get('OTP_HASH_SECRET', { infer: true });
    this.otpHashSecret =
      otpSecret && otpSecret.length >= 32
        ? otpSecret
        : nodeEnv === 'test'
          ? 'test-only-otp-hmac-secret-minimum-32-chars!'
          : '';
    const cooldownSeconds =
      this.configService.get('EMAIL_OTP_COOLDOWN_SECONDS', { infer: true }) ??
      EMAIL_OTP_COOLDOWN_SECONDS;
    this.otpCooldownMs = cooldownSeconds * 1000;
  }

  /**
   * Registers a new CUSTOMER or BUSINESS_OWNER account.
   * Per ADR-05 Option A (non-blocking verification banner), returns an authenticated
   * JSON token pair immediately using the same contract as login (ADR-18).
   */
  async register(dto: RegisterDto, req: Request): Promise<AuthSessionResponseDto> {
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
        phone: dto.phone && dto.phone.length > 0 ? dto.phone : null,
        role,
        emailVerified: false,
        isActive: true,
      },
      include: { business: { select: { id: true } } },
    });

    const tokens = await this.issueTokenPair(user.id, user.email, user.role, req);
    await this.authMailService.sendWelcomeEmail({
      userId: user.id,
      email: user.email,
      firstName: user.firstName,
    });
    if (this.authMailService.isEmailDeliveryEnabled()) {
      await this.createAndSendVerificationOtp(user.id, user.email, user.firstName);
    }

    return {
      ...tokens,
      user: this.toAuthUserDto(user),
    };
  }

  /**
   * Authenticates a user and returns JSON access + opaque refresh tokens (ADR-18).
   * Zero Set-Cookie headers are emitted.
   */
  async login(dto: LoginDto, req: Request): Promise<AuthSessionResponseDto> {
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

    const tokens = await this.issueTokenPair(user.id, user.email, user.role, req);
    return {
      ...tokens,
      user: this.toAuthUserDto(user),
    };
  }

  /**
   * Rotating refresh flow (ADR-06 / ADR-18):
   * Accepts `{ refreshToken }` in JSON body. Presenting an already-rotated or
   * revoked token triggers immediate revocation of the entire session family.
   */
  async refresh(dto: RefreshTokenDto, req: Request): Promise<TokenPairResponseDto> {
    const tokenHash = hashRefreshToken(dto.refreshToken);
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
        await this.revokeSessions(tx, { familyId: session.familyId }, 'TOKEN_REUSE_DETECTED');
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
        await this.revokeSessions(tx, { userId: session.userId }, 'ACCOUNT_DEACTIVATED');
        return { kind: 'inactive' as const };
      }

      const nextRawToken = await this.rotateSession(tx, session, meta, now);
      if (nextRawToken === null) {
        // A concurrent request used this token after it was read above.
        await this.revokeSessions(tx, { familyId: session.familyId }, 'TOKEN_REUSE_DETECTED');
        return { kind: 'reused' as const };
      }

      return {
        kind: 'rotated' as const,
        user: session.user,
        nextRawToken,
      };
    });

    if (rotation.kind !== 'rotated') {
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

    return {
      accessToken,
      refreshToken: rotation.nextRawToken,
      tokenType: TOKEN_TYPE_BEARER,
      expiresIn: this.accessExpiresInSeconds,
    };
  }

  /**
   * @Public() logout (ADR-18): accepts `{ refreshToken }` in JSON body and
   * succeeds even when the short-lived access JWT has expired.
   * Revokes the matching refresh session family idempotently.
   */
  async logout(dto: LogoutDto): Promise<Record<string, never>> {
    const tokenHash = hashRefreshToken(dto.refreshToken);
    const session = await this.prisma.refreshSession.findUnique({
      where: { tokenHash },
      select: { familyId: true },
    });

    if (session) {
      await this.revokeSessions(this.prisma, { familyId: session.familyId }, 'USER_LOGOUT');
    }

    return {};
  }

  async logoutAll(userId: string): Promise<{ sessionsRevoked: boolean }> {
    await this.revokeSessions(this.prisma, { userId }, 'LOGOUT_ALL');
    return { sessionsRevoked: true };
  }

  async verifyEmail(dto: VerifyEmailDto): Promise<{ emailVerified: boolean; alreadyVerified: boolean }> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, emailVerified: true },
    });

    if (!user) {
      throw new BadRequestException('Invalid verification code.');
    }

    if (user.emailVerified) {
      return { emailVerified: true, alreadyVerified: true };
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

    if (!this.otpHashSecret) {
      throw new BadRequestException('Verification code is invalid or expired.');
    }

    const expectedHash = hashEmailOtp(user.id, dto.otp, this.otpHashSecret);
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

    return { emailVerified: true, alreadyVerified: false };
  }

  async resendVerification(userId: string): Promise<{ sent: boolean }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, firstName: true, emailVerified: true },
    });
    if (!user) {
      throw new UnauthorizedException('User not found.');
    }
    if (user.emailVerified) {
      return { sent: false };
    }
    if (!this.authMailService.isEmailDeliveryEnabled()) {
      throw new ServiceUnavailableException(
        'Email verification is temporarily unavailable. You can continue using the currently available features.',
      );
    }

    // Enforce resend cooldown using the latest EMAIL_VERIFICATION token timestamp.
    const latest = await this.prisma.authToken.findFirst({
      where: {
        userId: user.id,
        type: AuthTokenType.EMAIL_VERIFICATION,
      },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });
    if (latest) {
      const elapsedMs = Date.now() - latest.createdAt.getTime();
      if (elapsedMs < this.otpCooldownMs) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((this.otpCooldownMs - elapsedMs) / 1000),
        );
        throw new HttpException(
          `Please wait ${retryAfterSeconds} seconds before requesting another verification code.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    const delivery = await this.createAndSendVerificationOtp(user.id, user.email, user.firstName);
    if (delivery.outcome === 'deferred') {
      throw new ServiceUnavailableException(
        'Email verification is temporarily unavailable. You can continue using the currently available features.',
      );
    }
    if (delivery.outcome === 'failed') {
      throw new ServiceUnavailableException(
        'We could not send the verification code right now. Please try again later.',
      );
    }
    return { sent: true };
  }

  /**
   * Step 1 of Password Recovery OTP flow:
   * - Non-enumerating: returns `{}` whether or not the account exists or is in cooldown.
   * - Returns honest `503` while outbound email delivery is deferred.
   * - Generates a CSPRNG 6-digit recovery OTP hashed with HMAC-SHA256 using a distinct
   *   `password-recovery-otp:` domain prefix so email-verify OTPs can never cross-match.
   * - Never emails a reset link or token.
   */
  async forgotPassword(dto: ForgotPasswordDto): Promise<Record<string, never>> {
    if (!this.authMailService.isEmailDeliveryEnabled()) {
      throw new ServiceUnavailableException(
        'Password recovery via email is temporarily unavailable. Please try again later.',
      );
    }

    if (!this.otpHashSecret) {
      throw new ServiceUnavailableException(
        'Password recovery via email is temporarily unavailable. Please try again later.',
      );
    }

    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, firstName: true, isActive: true },
    });

    if (user && user.isActive) {
      const now = new Date();

      // Silently enforce cooldown without disclosing whether the email is registered.
      const latest = await this.prisma.authToken.findFirst({
        where: {
          userId: user.id,
          type: AuthTokenType.PASSWORD_RESET,
        },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      });
      if (latest && now.getTime() - latest.createdAt.getTime() < this.otpCooldownMs) {
        return {};
      }

      const otp = generateEmailOtpForUser(user.email, this.nodeEnv);
      const tokenHash = hashPasswordRecoveryOtp(user.id, otp, this.otpHashSecret);
      const expiresAt = new Date(now.getTime() + PASSWORD_RECOVERY_OTP_TTL_MINUTES * 60 * 1000);

      await this.prisma.authToken.updateMany({
        where: {
          userId: user.id,
          type: AuthTokenType.PASSWORD_RESET,
          usedAt: null,
        },
        data: { usedAt: now },
      });

      await this.prisma.authToken.deleteMany({
        where: { userId: user.id, type: AuthTokenType.PASSWORD_RESET, tokenHash },
      });

      const created = await this.prisma.authToken.create({
        data: {
          userId: user.id,
          type: AuthTokenType.PASSWORD_RESET,
          tokenHash,
          attempts: 0,
          expiresAt,
        },
      });

      await this.authMailService.sendPasswordRecoveryOtp({
        userId: user.id,
        email: user.email,
        firstName: user.firstName,
        otp,
        tokenId: created.id,
      });
    }

    return {};
  }

  /**
   * Step 2 of Password Recovery OTP flow:
   * - Validates the 6-digit recovery OTP (15m expiry, max 5 attempts, single-use, HMAC-SHA256).
   * - Consumes the OTP atomically and issues a short-lived (10m), single-use, server-backed
   *   opaque reset authorization token returned in JSON (never emailed).
   */
  async verifyResetOtp(dto: VerifyResetOtpDto): Promise<VerifyResetOtpResponseDto> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, isActive: true },
    });

    if (!user || !user.isActive || !this.otpHashSecret) {
      throw new BadRequestException('Invalid or expired recovery code.');
    }

    const now = new Date();
    const token = await this.prisma.authToken.findFirst({
      where: {
        userId: user.id,
        type: AuthTokenType.PASSWORD_RESET,
        usedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!token || token.expiresAt <= now) {
      throw new BadRequestException('Invalid or expired recovery code.');
    }

    if (token.attempts >= EMAIL_OTP_MAX_ATTEMPTS) {
      throw new BadRequestException('Too many invalid attempts. Please request a new code.');
    }

    const expectedHash = hashPasswordRecoveryOtp(user.id, dto.otp, this.otpHashSecret);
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
          : 'Invalid or expired recovery code.',
      );
    }

    const rawResetToken = generateOpaqueToken(32);
    const resetTokenHash = hashPasswordResetToken(rawResetToken);
    const resetExpiresAt = new Date(
      now.getTime() + PASSWORD_RESET_AUTH_TTL_MINUTES * 60 * 1000,
    );

    await this.prisma.$transaction([
      // Mark recovery OTP (and any older pending recovery records) as consumed.
      this.prisma.authToken.updateMany({
        where: {
          userId: user.id,
          type: AuthTokenType.PASSWORD_RESET,
          usedAt: null,
        },
        data: { usedAt: now },
      }),
      // Store short-lived single-use reset authorization (distinct SHA-256 domain prefix).
      this.prisma.authToken.create({
        data: {
          userId: user.id,
          type: AuthTokenType.PASSWORD_RESET,
          tokenHash: resetTokenHash,
          attempts: 0,
          expiresAt: resetExpiresAt,
        },
      }),
    ]);

    return {
      resetToken: rawResetToken,
      expiresIn: PASSWORD_RESET_AUTH_TTL_MINUTES * 60,
    };
  }

  /**
   * Step 3 of Password Recovery OTP flow:
   * Consumes the short-lived reset authorization token, updates the password,
   * revokes all refresh sessions, and sends the Password Reset Successful confirmation email.
   */
  async resetPassword(dto: ResetPasswordDto): Promise<{ sessionsRevoked: boolean }> {
    const now = new Date();
    const tokenHash = hashPasswordResetToken(dto.token);

    const token = await this.prisma.authToken.findUnique({
      where: { tokenHash },
      include: {
        user: { select: { id: true, email: true, firstName: true, isActive: true } },
      },
    });

    if (
      !token ||
      token.type !== AuthTokenType.PASSWORD_RESET ||
      token.usedAt !== null ||
      token.expiresAt <= now ||
      !token.user.isActive
    ) {
      throw new BadRequestException('Password reset authorization is invalid or expired.');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_COST);

    await this.prisma.$transaction(async (tx) => {
      await tx.authToken.update({
        where: { id: token.id },
        data: { usedAt: now },
      });
      await tx.user.update({
        where: { id: token.userId },
        data: {
          passwordHash,
          passwordChangedAt: now,
        },
      });
      await this.revokeSessions(tx, { userId: token.userId }, 'PASSWORD_RESET');
    });

    const completedAtLabel = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Chicago',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    }).format(now);

    await this.authMailService.sendPasswordResetSuccess({
      userId: token.user.id,
      email: token.user.email,
      firstName: token.user.firstName,
      tokenId: token.id,
      completedAtLabel,
    });

    return { sessionsRevoked: true };
  }

  /**
   * Change password (ADR-18):
   * - If `dto.refreshToken` matches an active session owned by the caller,
   *   revokes all other families, rotates the current session, and returns a
   *   fresh JSON token pair.
   * - Otherwise revokes all active sessions and returns `{ sessionsRevoked: true }`.
   */
  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
    req: Request,
  ): Promise<{ data: ChangePasswordResponseDto; keptCurrent: boolean }> {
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
    const meta = this.extractRequestMeta(req);

    const outcome = await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          passwordHash: newPasswordHash,
          passwordChangedAt: now,
        },
      });

      if (!dto.refreshToken) {
        await this.revokeSessions(tx, { userId: user.id }, 'PASSWORD_CHANGED');
        return { keepCurrent: false as const };
      }

      const tokenHash = hashRefreshToken(dto.refreshToken);
      const currentSession = await tx.refreshSession.findUnique({
        where: { tokenHash },
        select: {
          id: true,
          userId: true,
          familyId: true,
          revokedAt: true,
          replacedBySessionId: true,
          expiresAt: true,
        },
      });

      if (
        !currentSession ||
        currentSession.userId !== user.id ||
        currentSession.revokedAt !== null ||
        currentSession.replacedBySessionId !== null ||
        currentSession.expiresAt <= now
      ) {
        await this.revokeSessions(tx, { userId: user.id }, 'PASSWORD_CHANGED');
        return { keepCurrent: false as const };
      }

      // Rotate the current device's refresh token.
      const nextRawToken = await this.rotateSession(tx, currentSession, meta, now);
      if (nextRawToken === null) {
        await this.revokeSessions(tx, { userId: user.id }, 'PASSWORD_CHANGED');
        return { keepCurrent: false as const };
      }

      // Revoke every other device/session family.
      await this.revokeSessions(
        tx,
        { userId: user.id, familyId: { not: currentSession.familyId } },
        'PASSWORD_CHANGED_OTHER_SESSIONS',
      );

      return { keepCurrent: true as const, nextRawToken };
    });

    if (outcome.keepCurrent) {
      const accessToken = await this.signAccessToken(user.id, user.email, user.role);
      return {
        keptCurrent: true,
        data: {
          accessToken,
          refreshToken: outcome.nextRawToken,
          tokenType: TOKEN_TYPE_BEARER,
          expiresIn: this.accessExpiresInSeconds,
        },
      };
    }

    return {
      keptCurrent: false,
      data: { sessionsRevoked: true },
    };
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
    await this.revokeSessions(this.prisma, { userId }, reason);
  }

  private async createAndSendVerificationOtp(
    userId: string,
    email: string,
    firstName: string,
  ): Promise<SendEmailResult> {
    if (!this.otpHashSecret) {
      return { outcome: 'failed' };
    }
    const now = new Date();
    const otp = generateEmailOtpForUser(email, this.nodeEnv);
    const tokenHash = hashEmailOtp(userId, otp, this.otpHashSecret);
    const expiresAt = new Date(now.getTime() + EMAIL_OTP_TTL_MINUTES * 60 * 1000);

    await this.prisma.authToken.updateMany({
      where: {
        userId,
        type: AuthTokenType.EMAIL_VERIFICATION,
        usedAt: null,
      },
      data: { usedAt: now },
    });

    // tokenHash is unique, so an earlier identical code (always the case with the static
    // development OTP) has to go before the new one can be stored.
    await this.prisma.authToken.deleteMany({
      where: { userId, type: AuthTokenType.EMAIL_VERIFICATION, tokenHash },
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

    return this.authMailService.sendEmailVerificationOtp({
      userId,
      email,
      firstName,
      otp,
      tokenId: created.id,
    });
  }

  /**
   * Revokes every active session that matches. An update waits for a refresh in progress but does
   * not see the successor row it commits, so the update repeats until nothing active is left.
   */
  private async revokeSessions(
    db: Prisma.TransactionClient,
    where: Prisma.RefreshSessionWhereInput,
    revokedReason: string,
  ): Promise<void> {
    let revoked: { count: number };
    do {
      revoked = await db.refreshSession.updateMany({
        where: { ...where, revokedAt: null },
        data: { revokedAt: new Date(), revokedReason },
      });
    } while (revoked.count > 0);
  }

  /**
   * Replaces an active session with its successor and returns the new raw token.
   * The conditional update is the single-use check: PostgreSQL lets only one of several
   * concurrent requests claim the row. Returns null when the token was already used or revoked.
   */
  private async rotateSession(
    tx: Prisma.TransactionClient,
    session: { id: string; userId: string; familyId: string },
    meta: RequestMeta,
    now: Date,
  ): Promise<string | null> {
    const nextSessionId = randomUUID();
    const claimed = await tx.refreshSession.updateMany({
      where: { id: session.id, revokedAt: null, replacedBySessionId: null },
      data: { replacedBySessionId: nextSessionId },
    });
    if (claimed.count !== 1) {
      return null;
    }

    const nextRawToken = generateOpaqueToken(32);
    await tx.refreshSession.create({
      data: {
        id: nextSessionId,
        userId: session.userId,
        familyId: session.familyId,
        tokenHash: hashRefreshToken(nextRawToken),
        expiresAt: new Date(now.getTime() + this.refreshTtlMs),
        userAgent: meta.userAgent,
        ipAddress: meta.ipAddress,
      },
    });
    return nextRawToken;
  }

  private async issueTokenPair(
    userId: string,
    email: string,
    role: UserRole,
    req: Request,
  ): Promise<TokenPairResponseDto> {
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
    return {
      accessToken,
      refreshToken: rawRefresh,
      tokenType: TOKEN_TYPE_BEARER,
      expiresIn: this.accessExpiresInSeconds,
    };
  }

  private async signAccessToken(
    userId: string,
    email: string,
    role: UserRole,
  ): Promise<string> {
    return this.jwtService.signAsync(
      { sub: userId, email, role },
      { secret: this.jwtSecret, expiresIn: this.accessExpiresInSeconds },
    );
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
