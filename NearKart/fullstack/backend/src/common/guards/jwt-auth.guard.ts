import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { UserRole } from '@prisma/client';
import type { AuthenticatedRequest } from '../decorators/current-user.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import type { ValidatedEnv } from '../../config/env.validation';
import { PrismaService } from '../../prisma/prisma.service';
import { ACCESS_COOKIE_NAME } from '../../modules/auth/auth.constants';

interface AccessJwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

/**
 * Global fail-closed JWT guard.
 * Precedence: HttpOnly nk_access cookie first, Authorization: Bearer fallback.
 * Verifies user still exists, is active, and token was issued after passwordChangedAt.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService<ValidatedEnv, true>,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractToken(request);
    if (!token) {
      throw new UnauthorizedException('Authentication required.');
    }

    const jwtSecret = this.configService.get('JWT_SECRET', { infer: true });
    if (!jwtSecret) {
      throw new UnauthorizedException('Authentication is not configured.');
    }

    let payload: AccessJwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<AccessJwtPayload>(token, {
        secret: jwtSecret,
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired access token.');
    }

    if (!payload.sub || typeof payload.sub !== 'string') {
      throw new UnauthorizedException('Invalid access token payload.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        role: true,
        isActive: true,
        passwordChangedAt: true,
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Account is inactive or unavailable.');
    }

    // Invalidate access JWTs issued before the most recent password change/reset.
    if (user.passwordChangedAt && typeof payload.iat === 'number') {
      const changedAtSeconds = Math.floor(user.passwordChangedAt.getTime() / 1000);
      if (payload.iat < changedAtSeconds) {
        throw new UnauthorizedException('Session expired due to password change.');
      }
    }

    request.user = {
      id: user.id,
      email: user.email,
      role: user.role,
    };
    return true;
  }

  private extractToken(request: AuthenticatedRequest): string | null {
    const cookies = (request.cookies ?? {}) as Record<string, unknown>;
    const cookieToken = cookies[ACCESS_COOKIE_NAME];
    if (typeof cookieToken === 'string' && cookieToken.trim().length > 0) {
      return cookieToken.trim();
    }

    const authHeader = request.headers.authorization;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      const bearer = authHeader.slice('Bearer '.length).trim();
      return bearer.length > 0 ? bearer : null;
    }

    return null;
  }
}
