import {
  type ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';
import type { AuthenticatedRequest } from '../../src/common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../src/common/guards/jwt-auth.guard';
import { RolesGuard } from '../../src/common/guards/roles.guard';
import type { ValidatedEnv } from '../../src/config/env.validation';
import { ACCESS_COOKIE_NAME } from '../../src/modules/auth/auth.constants';
import type { PrismaService } from '../../src/prisma/prisma.service';

function makeContext(req: Partial<AuthenticatedRequest>): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as unknown as ExecutionContext;
}

describe('JwtAuthGuard & RolesGuard', () => {
  const secret = 'guard-unit-test-secret-32-chars!!';
  const jwtService = new JwtService({});

  function buildJwtGuard(options: {
    isPublic?: boolean;
    user?: {
      id: string;
      email: string;
      role: UserRole;
      isActive: boolean;
      passwordChangedAt: Date | null;
    } | null;
  }) {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(Boolean(options.isPublic)),
    } as unknown as Reflector;
    const config = {
      get: jest.fn().mockReturnValue(secret),
    } as unknown as ConfigService<ValidatedEnv, true>;
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue(options.user ?? null),
      },
    } as unknown as PrismaService;
    return new JwtAuthGuard(reflector, jwtService, config, prisma);
  }

  it('allows @Public() routes without token', async () => {
    const guard = buildJwtGuard({ isPublic: true });
    await expect(guard.canActivate(makeContext({ cookies: {}, headers: {} }))).resolves.toBe(
      true,
    );
  });

  it('prefers nk_access cookie over Authorization Bearer header', async () => {
    const cookieToken = await jwtService.signAsync(
      { sub: 'u-cookie', email: 'cookie@example.com', role: UserRole.CUSTOMER },
      { secret, expiresIn: 900 },
    );
    const guard = buildJwtGuard({
      user: {
        id: 'u-cookie',
        email: 'cookie@example.com',
        role: UserRole.CUSTOMER,
        isActive: true,
        passwordChangedAt: null,
      },
    });
    const req: Partial<AuthenticatedRequest> = {
      cookies: { [ACCESS_COOKIE_NAME]: cookieToken },
      headers: { authorization: 'Bearer invalid-token' },
    };
    await expect(guard.canActivate(makeContext(req))).resolves.toBe(true);
    expect(req.user?.id).toBe('u-cookie');
  });

  it('accepts valid Bearer token when cookie is absent', async () => {
    const bearer = await jwtService.signAsync(
      { sub: 'u-bearer', email: 'bearer@example.com', role: UserRole.BUSINESS_OWNER },
      { secret, expiresIn: 900 },
    );
    const guard = buildJwtGuard({
      user: {
        id: 'u-bearer',
        email: 'bearer@example.com',
        role: UserRole.BUSINESS_OWNER,
        isActive: true,
        passwordChangedAt: null,
      },
    });
    const req: Partial<AuthenticatedRequest> = {
      cookies: {},
      headers: { authorization: `Bearer ${bearer}` },
    };
    await expect(guard.canActivate(makeContext(req))).resolves.toBe(true);
    expect(req.user?.role).toBe(UserRole.BUSINESS_OWNER);
  });

  it('rejects missing token, inactive users, and tokens issued before passwordChangedAt', async () => {
    const guardNoUser = buildJwtGuard({ user: null });
    await expect(
      guardNoUser.canActivate(makeContext({ cookies: {}, headers: {} })),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    const token = await jwtService.signAsync(
      { sub: 'u-1', email: 'a@example.com', role: UserRole.CUSTOMER },
      { secret, expiresIn: 900 },
    );

    const guardInactive = buildJwtGuard({
      user: {
        id: 'u-1',
        email: 'a@example.com',
        role: UserRole.CUSTOMER,
        isActive: false,
        passwordChangedAt: null,
      },
    });
    await expect(
      guardInactive.canActivate(
        makeContext({ cookies: { [ACCESS_COOKIE_NAME]: token }, headers: {} }),
      ),
    ).rejects.toThrow(/inactive/i);

    const guardPwdChanged = buildJwtGuard({
      user: {
        id: 'u-1',
        email: 'a@example.com',
        role: UserRole.CUSTOMER,
        isActive: true,
        passwordChangedAt: new Date(Date.now() + 60_000),
      },
    });
    await expect(
      guardPwdChanged.canActivate(
        makeContext({ cookies: { [ACCESS_COOKIE_NAME]: token }, headers: {} }),
      ),
    ).rejects.toThrow(/password change/i);
  });

  it('enforces required roles in RolesGuard', () => {
    const reflectorOwner = {
      getAllAndOverride: jest.fn().mockReturnValue([UserRole.BUSINESS_OWNER]),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflectorOwner);

    expect(
      guard.canActivate(
        makeContext({
          user: { id: '1', email: 'o@example.com', role: UserRole.BUSINESS_OWNER },
        }),
      ),
    ).toBe(true);

    expect(() =>
      guard.canActivate(
        makeContext({
          user: { id: '2', email: 'c@example.com', role: UserRole.CUSTOMER },
        }),
      ),
    ).toThrow(ForbiddenException);
  });
});
