import {
  BadRequestException,
  ConflictException,
  HttpException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthTokenType, UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';
import type { Request } from 'express';
import type { ValidatedEnv } from '../../src/config/env.validation';
import { EMAIL_OTP_MAX_ATTEMPTS } from '../../src/modules/auth/auth.constants';
import {
  hashEmailOtp,
  hashPasswordResetToken,
  hashRefreshToken,
} from '../../src/modules/auth/auth.crypto';
import type { AuthMailService } from '../../src/modules/auth/auth-mail.service';
import { AuthService } from '../../src/modules/auth/auth.service';
import type { CloudinaryService } from '../../src/modules/uploads/cloudinary.service';
import { UsersService } from '../../src/modules/users/users.service';
import type { PrismaService } from '../../src/prisma/prisma.service';

interface MockUser {
  id: string;
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: UserRole;
  avatarUrl: string | null;
  emailVerified: boolean;
  isActive: boolean;
  passwordChangedAt: Date | null;
  createdAt: Date;
  business: { id: string } | null;
}

interface MockRefreshSession {
  id: string;
  userId: string;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  revokedReason: string | null;
  replacedBySessionId: string | null;
  userAgent: string | null;
  ipAddress: string | null;
}

interface MockAuthToken {
  id: string;
  userId: string;
  type: AuthTokenType;
  tokenHash: string;
  attempts: number;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

interface MockStore {
  users: MockUser[];
  sessions: MockRefreshSession[];
  tokens: MockAuthToken[];
}

function createFakePrisma(store: MockStore) {
  let idCounter = 1;
  const nextId = (prefix: string) => `${prefix}-${idCounter++}`;

  const client = {
    user: {
      findUnique: jest.fn(
        async (args: {
          where: { id?: string; email?: string };
          include?: { business?: unknown };
        }) => {
          const found = store.users.find((u) =>
            args.where.id ? u.id === args.where.id : u.email === args.where.email,
          );
          return found ? { ...found } : null;
        },
      ),
      create: jest.fn(async (args: { data: Partial<MockUser> }) => {
        const user: MockUser = {
          id: nextId('user'),
          email: args.data.email ?? '',
          passwordHash: args.data.passwordHash ?? '',
          firstName: args.data.firstName ?? '',
          lastName: args.data.lastName ?? '',
          phone: args.data.phone ?? null,
          role: args.data.role ?? UserRole.CUSTOMER,
          avatarUrl: null,
          emailVerified: args.data.emailVerified ?? false,
          isActive: args.data.isActive ?? true,
          passwordChangedAt: null,
          createdAt: new Date(),
          business: null,
        };
        store.users.push(user);
        return { ...user };
      }),
      update: jest.fn(
        async (args: { where: { id: string }; data: Partial<MockUser> }) => {
          const user = store.users.find((u) => u.id === args.where.id);
          if (!user) throw new Error('User not found');
          Object.assign(user, args.data);
          return { ...user };
        },
      ),
    },
    refreshSession: {
      create: jest.fn(async (args: { data: Partial<MockRefreshSession> }) => {
        const session: MockRefreshSession = {
          id: args.data.id ?? nextId('sess'),
          userId: args.data.userId ?? '',
          familyId: args.data.familyId ?? '',
          tokenHash: args.data.tokenHash ?? '',
          expiresAt: args.data.expiresAt ?? new Date(),
          revokedAt: null,
          revokedReason: null,
          replacedBySessionId: null,
          userAgent: args.data.userAgent ?? null,
          ipAddress: args.data.ipAddress ?? null,
        };
        store.sessions.push(session);
        return { ...session };
      }),
      findUnique: jest.fn(
        async (args: { where: { tokenHash: string }; include?: { user?: unknown } }) => {
          const session = store.sessions.find((s) => s.tokenHash === args.where.tokenHash);
          if (!session) return null;
          if (args.include?.user) {
            const user = store.users.find((u) => u.id === session.userId);
            return { ...session, user: user ? { ...user } : null };
          }
          return { ...session };
        },
      ),
      update: jest.fn(
        async (args: { where: { id: string }; data: Partial<MockRefreshSession> }) => {
          const session = store.sessions.find((s) => s.id === args.where.id);
          if (!session) throw new Error('Session not found');
          Object.assign(session, args.data);
          return { ...session };
        },
      ),
      updateMany: jest.fn(
        async (args: {
          where: {
            id?: string;
            userId?: string;
            familyId?: string | { not: string };
            revokedAt?: null;
            replacedBySessionId?: null;
          };
          data: Partial<MockRefreshSession>;
        }) => {
          let count = 0;
          for (const session of store.sessions) {
            if (args.where.id && session.id !== args.where.id) continue;
            if (args.where.replacedBySessionId === null && session.replacedBySessionId !== null) {
              continue;
            }
            if (args.where.userId && session.userId !== args.where.userId) continue;
            if (args.where.revokedAt === null && session.revokedAt !== null) continue;
            if (typeof args.where.familyId === 'string') {
              if (session.familyId !== args.where.familyId) continue;
            } else if (args.where.familyId && 'not' in args.where.familyId) {
              if (session.familyId === args.where.familyId.not) continue;
            }
            Object.assign(session, args.data);
            count += 1;
          }
          return { count };
        },
      ),
    },
    authToken: {
      deleteMany: jest.fn(async (args: { where: { userId: string; tokenHash: string } }) => {
        const before = store.tokens.length;
        store.tokens = store.tokens.filter(
          (t) => t.userId !== args.where.userId || t.tokenHash !== args.where.tokenHash,
        );
        return { count: before - store.tokens.length };
      }),
      create: jest.fn(async (args: { data: Partial<MockAuthToken> }) => {
        // Mirrors the AuthToken.tokenHash unique constraint.
        if (store.tokens.some((t) => t.tokenHash === args.data.tokenHash)) {
          throw new Error('Unique constraint failed on tokenHash');
        }
        const token: MockAuthToken = {
          id: nextId('tok'),
          userId: args.data.userId ?? '',
          type: args.data.type ?? AuthTokenType.EMAIL_VERIFICATION,
          tokenHash: args.data.tokenHash ?? '',
          attempts: args.data.attempts ?? 0,
          expiresAt: args.data.expiresAt ?? new Date(),
          usedAt: null,
          createdAt: new Date(),
        };
        store.tokens.push(token);
        return { ...token };
      }),
      findFirst: jest.fn(
        async (args: {
          where: { userId?: string; type?: AuthTokenType; usedAt?: null };
        }) => {
          const matches = store.tokens
            .filter((t) => {
              if (args.where.userId && t.userId !== args.where.userId) return false;
              if (args.where.type && t.type !== args.where.type) return false;
              if (args.where.usedAt === null && t.usedAt !== null) return false;
              return true;
            })
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
          return matches[0] ? { ...matches[0] } : null;
        },
      ),
      findUnique: jest.fn(
        async (args: { where: { tokenHash: string }; include?: { user?: unknown } }) => {
          const token = store.tokens.find((t) => t.tokenHash === args.where.tokenHash);
          if (!token) return null;
          if (args.include?.user) {
            const user = store.users.find((u) => u.id === token.userId);
            return { ...token, user: user ? { ...user } : null };
          }
          return { ...token };
        },
      ),
      update: jest.fn(
        async (args: { where: { id: string }; data: Partial<MockAuthToken> }) => {
          const token = store.tokens.find((t) => t.id === args.where.id);
          if (!token) throw new Error('Token not found');
          Object.assign(token, args.data);
          return { ...token };
        },
      ),
      updateMany: jest.fn(
        async (args: {
          where: { userId?: string; type?: AuthTokenType; usedAt?: null };
          data: Partial<MockAuthToken>;
        }) => {
          let count = 0;
          for (const token of store.tokens) {
            if (args.where.userId && token.userId !== args.where.userId) continue;
            if (args.where.type && token.type !== args.where.type) continue;
            if (args.where.usedAt === null && token.usedAt !== null) continue;
            Object.assign(token, args.data);
            count += 1;
          }
          return { count };
        },
      ),
    },
    $transaction: jest.fn(),
  };
  client.$transaction.mockImplementation(async (arg: unknown) => {
    if (typeof arg === 'function') {
      return (arg as (tx: typeof client) => Promise<unknown>)(client);
    }
    return Promise.all(arg as Promise<unknown>[]);
  });

  return client;
}

function createMockReq(): Request {
  return {
    headers: { 'user-agent': 'jest-test-agent' },
    ip: '127.0.0.1',
  } as unknown as Request;
}

function createConfigMock(nodeEnv = 'test'): ConfigService<ValidatedEnv, true> {
  const map: Record<string, unknown> = {
    JWT_ACCESS_EXPIRES_IN: '15m',
    REFRESH_TOKEN_EXPIRES_DAYS: 14,
    NODE_ENV: nodeEnv,
    JWT_SECRET: 'unit-test-secret-minimum-32-chars!!',
    OTP_HASH_SECRET: 'test-only-otp-hmac-secret-minimum-32-chars!',
    EMAIL_OTP_COOLDOWN_SECONDS: 60,
  };
  return {
    get: jest.fn((key: string) => map[key]),
  } as unknown as ConfigService<ValidatedEnv, true>;
}

describe('AuthService & UsersService (ADR-18 JSON Token Contract)', () => {
  let store: MockStore;
  let prismaMock: ReturnType<typeof createFakePrisma>;
  let mailMock: jest.Mocked<AuthMailService>;
  let authService: AuthService;
  let usersService: UsersService;

  beforeEach(() => {
    store = { users: [], sessions: [], tokens: [] };
    prismaMock = createFakePrisma(store);
    mailMock = {
      isEmailDeliveryEnabled: jest.fn().mockReturnValue(true),
      sendWelcomeEmail: jest.fn().mockResolvedValue(undefined),
      sendEmailVerificationOtp: jest.fn().mockResolvedValue({ outcome: 'sent' }),
      sendPasswordRecoveryOtp: jest.fn().mockResolvedValue({ outcome: 'sent' }),
      sendPasswordResetSuccess: jest.fn().mockResolvedValue({ outcome: 'sent' }),
    } as unknown as jest.Mocked<AuthMailService>;

    authService = new AuthService(
      prismaMock as unknown as PrismaService,
      new JwtService({}),
      createConfigMock(),
      mailMock,
    );
    const cloudinaryMock = {
      replaceImage: jest.fn(),
      getOwnerPrefix: jest.fn((_p: string, id: string) => `nearkart/avatars/${id}/`),
      assertOwnershipPrefix: jest.fn(),
      deleteAssetSafely: jest.fn(),
    } as unknown as CloudinaryService;
    usersService = new UsersService(
      prismaMock as unknown as PrismaService,
      cloudinaryMock,
    );
  });

  it('registers a user, hashes password with bcrypt, returns JSON token pair + user, and sends OTP', async () => {
    const result = await authService.register(
      {
        email: 'Alice@Example.com',
        password: 'StrongPassword1!',
        firstName: 'Alice',
        lastName: 'Smith',
        role: 'CUSTOMER',
      },
      createMockReq(),
    );

    expect(result.tokenType).toBe('Bearer');
    expect(result.expiresIn).toBe(900);
    expect(typeof result.accessToken).toBe('string');
    expect(typeof result.refreshToken).toBe('string');
    expect(result.user.email).toBe('alice@example.com');
    expect(result.user.emailVerified).toBe(false);
    expect(store.users[0].passwordHash).not.toBe('StrongPassword1!');
    expect(await bcrypt.compare('StrongPassword1!', store.users[0].passwordHash)).toBe(true);
    expect(mailMock.sendEmailVerificationOtp).toHaveBeenCalledTimes(1);
    expect(store.sessions[0].tokenHash).not.toBe(result.refreshToken);
    expect(store.sessions[0].tokenHash).toBe(hashRefreshToken(result.refreshToken));
  });

  it('rejects duplicate email registration with ConflictException', async () => {
    await authService.register(
      {
        email: 'dup@example.com',
        password: 'StrongPassword1!',
        firstName: 'A',
        lastName: 'B',
        role: 'CUSTOMER',
      },
      createMockReq(),
    );

    await expect(
      authService.register(
        {
          email: 'DUP@example.com',
          password: 'StrongPassword1!',
          firstName: 'A',
          lastName: 'B',
          role: 'CUSTOMER',
        },
        createMockReq(),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('logs in valid users returning JSON tokens and rejects bad credentials or inactive accounts', async () => {
    await authService.register(
      {
        email: 'bob@example.com',
        password: 'StrongPassword1!',
        firstName: 'Bob',
        lastName: 'Jones',
        role: 'BUSINESS_OWNER',
      },
      createMockReq(),
    );

    const loggedIn = await authService.login(
      { email: 'bob@example.com', password: 'StrongPassword1!' },
      createMockReq(),
    );
    expect(loggedIn.user.role).toBe(UserRole.BUSINESS_OWNER);
    expect(loggedIn.tokenType).toBe('Bearer');
    expect(loggedIn.expiresIn).toBe(900);
    expect(loggedIn.accessToken.length).toBeGreaterThan(20);
    expect(loggedIn.refreshToken.length).toBeGreaterThan(20);

    await expect(
      authService.login(
        { email: 'bob@example.com', password: 'WrongPassword!' },
        createMockReq(),
      ),
    ).rejects.toThrow('Invalid email or password.');

    await expect(
      authService.login(
        { email: 'missing@example.com', password: 'WrongPassword!' },
        createMockReq(),
      ),
    ).rejects.toThrow('Invalid email or password.');

    store.users[0].isActive = false;
    await expect(
      authService.login(
        { email: 'bob@example.com', password: 'StrongPassword1!' },
        createMockReq(),
      ),
    ).rejects.toThrow('Account is inactive or disabled.');
  });

  it('verifies email OTP, rejects wrong/expired/reused OTP, and locks after 5 attempts', async () => {
    await authService.register(
      {
        email: 'otp@example.com',
        password: 'StrongPassword1!',
        firstName: 'Cara',
        lastName: 'Lee',
        role: 'CUSTOMER',
      },
      createMockReq(),
    );

    for (let i = 1; i <= EMAIL_OTP_MAX_ATTEMPTS - 1; i += 1) {
      await expect(
        authService.verifyEmail({ email: 'otp@example.com', otp: '000000' }),
      ).rejects.toThrow('Invalid verification code.');
      expect(store.tokens[0].attempts).toBe(i);
      expect(store.tokens[0].usedAt).toBeNull();
    }

    await expect(
      authService.verifyEmail({ email: 'otp@example.com', otp: '000000' }),
    ).rejects.toThrow('Too many invalid attempts');
    expect(store.tokens[0].usedAt).not.toBeNull();

    // Resend within cooldown window is rejected with 429
    await expect(authService.resendVerification(store.users[0].id)).rejects.toBeInstanceOf(
      HttpException,
    );

    // After cooldown expires, resend invalidates previous OTP and issues a fresh CSPRNG OTP
    store.tokens[0].createdAt = new Date(Date.now() - 61_000);
    await authService.resendVerification(store.users[0].id);
    const sentOtp = mailMock.sendEmailVerificationOtp.mock.calls[1][0].otp;
    expect(sentOtp).toMatch(/^\d{6}$/);
    expect(store.tokens[1].tokenHash).not.toBe(sentOtp);
    const verified = await authService.verifyEmail({
      email: 'otp@example.com',
      otp: sentOtp,
    });
    expect(verified).toEqual({ emailVerified: true, alreadyVerified: false });
    expect(store.users[0].emailVerified).toBe(true);

    const again = await authService.verifyEmail({
      email: 'otp@example.com',
      otp: sentOtp,
    });
    expect(again).toEqual({ emailVerified: true, alreadyVerified: true });
  });

  it('reports an error instead of success when a resent code is not accepted by the provider', async () => {
    const registered = await authService.register(
      {
        email: 'undelivered@example.com',
        password: 'Password123!',
        firstName: 'No',
        lastName: 'Mail',
        role: 'CUSTOMER',
      },
      createMockReq(),
    );
    store.tokens[0].createdAt = new Date(Date.now() - 61_000);
    mailMock.sendEmailVerificationOtp.mockResolvedValueOnce({ outcome: 'failed' });
    await expect(authService.resendVerification(registered.user.id)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('rejects expired OTP tokens and verifies leading-zero OTPs accurately', async () => {
    const reg = await authService.register(
      {
        email: 'exp@example.com',
        password: 'StrongPassword1!',
        firstName: 'Dan',
        lastName: 'Kim',
        role: 'CUSTOMER',
      },
      createMockReq(),
    );
    const issuedOtp = mailMock.sendEmailVerificationOtp.mock.calls[0][0].otp;
    store.tokens[0].expiresAt = new Date(Date.now() - 1000);

    await expect(
      authService.verifyEmail({ email: 'exp@example.com', otp: issuedOtp }),
    ).rejects.toThrow('expired');

    // Leading-zero OTP check using HMAC-SHA256
    store.tokens[0].expiresAt = new Date(Date.now() + 60_000);
    store.tokens[0].tokenHash = hashEmailOtp(
      reg.user.id,
      '004291',
      'test-only-otp-hmac-secret-minimum-32-chars!',
    );
    await expect(
      authService.verifyEmail({ email: 'exp@example.com', otp: '4291' }),
    ).rejects.toThrow('Invalid verification code.');
    const ok = await authService.verifyEmail({ email: 'exp@example.com', otp: '004291' });
    expect(ok.emailVerified).toBe(true);
  });

  it('rotates refresh tokens via JSON and revokes entire family on reuse detection', async () => {
    const reg = await authService.register(
      {
        email: 'rot@example.com',
        password: 'StrongPassword1!',
        firstName: 'Eve',
        lastName: 'Ng',
        role: 'CUSTOMER',
      },
      createMockReq(),
    );

    const rotated = await authService.refresh(
      { refreshToken: reg.refreshToken },
      createMockReq(),
    );
    expect(rotated.tokenType).toBe('Bearer');
    expect(rotated.expiresIn).toBe(900);
    expect(rotated.refreshToken).not.toBe(reg.refreshToken);
    expect(store.sessions[0].replacedBySessionId).toBe(store.sessions[1].id);

    await expect(
      authService.refresh({ refreshToken: reg.refreshToken }, createMockReq()),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(store.sessions[0].revokedReason).toBe('TOKEN_REUSE_DETECTED');
    expect(store.sessions[1].revokedReason).toBe('TOKEN_REUSE_DETECTED');
  });

  it('accepts one refresh token only once when several requests use it at the same time', async () => {
    const reg = await authService.register(
      {
        email: 'race@example.com',
        password: 'StrongPassword1!',
        firstName: 'Gil',
        lastName: 'Ray',
        role: 'CUSTOMER',
      },
      createMockReq(),
    );

    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () =>
        authService.refresh({ refreshToken: reg.refreshToken }, createMockReq()),
      ),
    );

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(store.sessions).toHaveLength(2);
    expect(store.sessions.every((x) => x.revokedReason === 'TOKEN_REUSE_DETECTED')).toBe(true);
  });

  it('rejects unknown, expired and deactivated-account refresh tokens without rotating', async () => {
    const reg = await authService.register(
      {
        email: 'exp@example.com',
        password: 'StrongPassword1!',
        firstName: 'Ida',
        lastName: 'Poe',
        role: 'CUSTOMER',
      },
      createMockReq(),
    );

    await expect(
      authService.refresh({ refreshToken: 'unknown-refresh-token-value' }, createMockReq()),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    store.users[0].isActive = false;
    await expect(
      authService.refresh({ refreshToken: reg.refreshToken }, createMockReq()),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(store.sessions[0].revokedReason).toBe('ACCOUNT_DEACTIVATED');

    store.users[0].isActive = true;
    store.sessions[0].revokedAt = null;
    store.sessions[0].expiresAt = new Date(Date.now() - 1000);
    await expect(
      authService.refresh({ refreshToken: reg.refreshToken }, createMockReq()),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(store.sessions[0].revokedReason).toBe('EXPIRED');
    expect(store.sessions).toHaveLength(1);
  });

  it('stores only the SHA-256 hash of a 32-byte opaque refresh token', async () => {
    const reg = await authService.register(
      {
        email: 'hash@example.com',
        password: 'StrongPassword1!',
        firstName: 'Jo',
        lastName: 'Kim',
        role: 'CUSTOMER',
      },
      createMockReq(),
    );
    expect(Buffer.from(reg.refreshToken, 'base64url')).toHaveLength(32);
    expect(store.sessions[0].tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(store.sessions)).not.toContain(reg.refreshToken);
  });

  it('revokes target session family on logout and all families on logout-all', async () => {
    const dev1 = await authService.register(
      {
        email: 'out@example.com',
        password: 'StrongPassword1!',
        firstName: 'Fay',
        lastName: 'Wu',
        role: 'CUSTOMER',
      },
      createMockReq(),
    );
    await authService.login(
      { email: 'out@example.com', password: 'StrongPassword1!' },
      createMockReq(),
    );

    await authService.logout({ refreshToken: dev1.refreshToken });
    expect(store.sessions[0].revokedReason).toBe('USER_LOGOUT');
    expect(store.sessions[1].revokedAt).toBeNull();

    await authService.logoutAll(store.users[0].id);
    expect(store.sessions[1].revokedReason).toBe('LOGOUT_ALL');
  });

  it('also revokes a session that a refresh in progress commits during logout', async () => {
    const reg = await authService.register(
      {
        email: 'late@example.com',
        password: 'StrongPassword1!',
        firstName: 'Lee',
        lastName: 'Fox',
        role: 'CUSTOMER',
      },
      createMockReq(),
    );
    // PostgreSQL hides a row from an update that was already waiting when the row was committed.
    const revoke = prismaMock.refreshSession.updateMany.getMockImplementation();
    prismaMock.refreshSession.updateMany.mockImplementationOnce(async (args) => {
      const result = await revoke!(args);
      store.sessions.push({
        ...store.sessions[0],
        id: 'successor',
        tokenHash: 'successor-hash',
        revokedAt: null,
        revokedReason: null,
      });
      return result;
    });

    await authService.logout({ refreshToken: reg.refreshToken });
    expect(store.sessions.map((x) => x.revokedReason)).toEqual(['USER_LOGOUT', 'USER_LOGOUT']);
  });

  it('handles 2-step Password Recovery OTP without enumeration, blocks cross-purpose OTP reuse, revokes sessions, and sends reset-success email', async () => {
    const missing = await authService.forgotPassword({ email: 'nobody@example.com' });
    expect(missing).toEqual({});
    expect(mailMock.sendPasswordRecoveryOtp).not.toHaveBeenCalled();

    await authService.register(
      {
        email: 'reset@example.com',
        password: 'OldPassword1!',
        firstName: 'Gina',
        lastName: 'Ray',
        role: 'CUSTOMER',
      },
      createMockReq(),
    );
    const verifyEmailOtp = mailMock.sendEmailVerificationOtp.mock.calls[0][0].otp;

    await authService.forgotPassword({ email: 'reset@example.com' });
    expect(mailMock.sendPasswordRecoveryOtp).toHaveBeenCalledTimes(1);

    const recoveryOtp = mailMock.sendPasswordRecoveryOtp.mock.calls[0][0].otp;
    expect(recoveryOtp).toMatch(/^\d{6}$/);

    // Silent cooldown prevents spam without revealing account existence
    await authService.forgotPassword({ email: 'reset@example.com' });
    expect(mailMock.sendPasswordRecoveryOtp).toHaveBeenCalledTimes(1);

    // Cross-purpose isolation: email-verification OTP MUST NOT pass password recovery!
    if (verifyEmailOtp !== recoveryOtp) {
      await expect(
        authService.verifyResetOtp({ email: 'reset@example.com', otp: verifyEmailOtp }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }

    // Wrong OTP increments attempts
    const badOtp = recoveryOtp === '000000' ? '999999' : '000000';
    await expect(
      authService.verifyResetOtp({ email: 'reset@example.com', otp: badOtp }),
    ).rejects.toBeInstanceOf(BadRequestException);

    // Valid recovery OTP cannot be used for email verification either!
    if (verifyEmailOtp !== recoveryOtp) {
      await expect(
        authService.verifyEmail({ email: 'reset@example.com', otp: recoveryOtp }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }

    // Valid recovery OTP returns short-lived single-use reset authorization
    const verified = await authService.verifyResetOtp({
      email: 'reset@example.com',
      otp: recoveryOtp,
    });
    expect(verified.expiresIn).toBe(600);
    expect(verified.resetToken.length).toBeGreaterThanOrEqual(32);

    // Reusing consumed recovery OTP fails
    await expect(
      authService.verifyResetOtp({ email: 'reset@example.com', otp: recoveryOtp }),
    ).rejects.toBeInstanceOf(BadRequestException);

    // Raw OTP itself cannot be passed directly to resetPassword
    await expect(
      authService.resetPassword({ token: recoveryOtp, newPassword: 'NewPassword2!' }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(
      store.tokens.some((t) => t.tokenHash === hashPasswordResetToken(verified.resetToken)),
    ).toBe(true);

    // Reset completes, revokes sessions, and emails Password Reset Successful!
    await authService.resetPassword({
      token: verified.resetToken,
      newPassword: 'NewPassword2!',
    });
    expect(store.sessions[0].revokedReason).toBe('PASSWORD_RESET');
    expect(store.users[0].passwordChangedAt).not.toBeNull();
    expect(mailMock.sendPasswordResetSuccess).toHaveBeenCalledTimes(1);

    // Reset authorization token is single-use
    await expect(
      authService.resetPassword({
        token: verified.resetToken,
        newPassword: 'AnotherPassword3!',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      authService.login(
        { email: 'reset@example.com', password: 'NewPassword2!' },
        createMockReq(),
      ),
    ).resolves.toMatchObject({ user: { email: 'reset@example.com' } });
  }, 15_000);

  it('locks password recovery OTP after 5 invalid attempts and rejects expired OTPs', async () => {
    await authService.register(
      {
        email: 'lock@example.com',
        password: 'OldPassword1!',
        firstName: 'Sam',
        lastName: 'Lock',
        role: 'CUSTOMER',
      },
      createMockReq(),
    );
    await authService.forgotPassword({ email: 'lock@example.com' });
    const recoveryOtp = mailMock.sendPasswordRecoveryOtp.mock.calls[0][0].otp;
    const wrongOtp = recoveryOtp === '111111' ? '222222' : '111111';

    for (let i = 0; i < 5; i += 1) {
      await expect(
        authService.verifyResetOtp({ email: 'lock@example.com', otp: wrongOtp }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }

    // Even the real OTP is rejected after lockout
    await expect(
      authService.verifyResetOtp({ email: 'lock@example.com', otp: recoveryOtp }),
    ).rejects.toBeInstanceOf(BadRequestException);

    // Advance past cooldown and test expiry
    const recToken = store.tokens.find((t) => t.type === AuthTokenType.PASSWORD_RESET)!;
    recToken.createdAt = new Date(Date.now() - 120_000);
    await authService.forgotPassword({ email: 'lock@example.com' });
    const freshOtp = mailMock.sendPasswordRecoveryOtp.mock.calls[1][0].otp;
    const freshRow = store.tokens[store.tokens.length - 1];
    freshRow.expiresAt = new Date(Date.now() - 1_000);

    await expect(
      authService.verifyResetOtp({ email: 'lock@example.com', otp: freshOtp }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('change-password rotates matching refreshToken family and revokes others; revokes all when omitted', async () => {
    const dev1 = await authService.register(
      {
        email: 'chg@example.com',
        password: 'Password1!',
        firstName: 'Hank',
        lastName: 'Yu',
        role: 'CUSTOMER',
      },
      createMockReq(),
    );
    await authService.login(
      { email: 'chg@example.com', password: 'Password1!' },
      createMockReq(),
    );

    const kept = await authService.changePassword(
      store.users[0].id,
      {
        currentPassword: 'Password1!',
        newPassword: 'Password2!',
        refreshToken: dev1.refreshToken,
      },
      createMockReq(),
    );
    expect(kept.keptCurrent).toBe(true);
    expect(kept.data.tokenType).toBe('Bearer');
    expect(kept.data.refreshToken).toBeDefined();
    expect(store.sessions[0].replacedBySessionId).toBe(store.sessions[2].id);
    expect(store.sessions[1].revokedReason).toBe('PASSWORD_CHANGED_OTHER_SESSIONS');
    expect(store.sessions[2].revokedAt).toBeNull();

    const revokedAll = await authService.changePassword(
      store.users[0].id,
      { currentPassword: 'Password2!', newPassword: 'Password3!' },
      createMockReq(),
    );
    expect(revokedAll.keptCurrent).toBe(false);
    expect(revokedAll.data).toEqual({ sessionsRevoked: true });
    expect(store.sessions[2].revokedReason).toBe('PASSWORD_CHANGED');
  });

  it('updates whitelisted user profile fields only', async () => {
    const reg = await authService.register(
      {
        email: 'prof@example.com',
        password: 'Password1!',
        firstName: 'Iris',
        lastName: 'Cole',
        role: 'CUSTOMER',
      },
      createMockReq(),
    );
    const issuedOtp = mailMock.sendEmailVerificationOtp.mock.calls[0][0].otp;
    expect(store.tokens[0].tokenHash).toBe(
      hashEmailOtp(reg.user.id, issuedOtp, 'test-only-otp-hmac-secret-minimum-32-chars!'),
    );

    const updated = await usersService.updateMyProfile(reg.user.id, {
      firstName: 'Irene',
      phone: '+15125550101',
    });
    expect(updated.firstName).toBe('Irene');
    expect(updated.lastName).toBe('Cole');
    expect(updated.phone).toBe('+15125550101');
  });

  it('keeps register/login/change-password working and returns 503 on email-dependent endpoints when deferred', async () => {
    mailMock.isEmailDeliveryEnabled.mockReturnValue(false);

    const reg = await authService.register(
      {
        email: 'deferred@example.com',
        password: 'StrongPassword1!',
        firstName: 'Defer',
        lastName: 'User',
        role: 'CUSTOMER',
      },
      createMockReq(),
    );

    expect(reg.user.emailVerified).toBe(false);
    expect(mailMock.sendEmailVerificationOtp).not.toHaveBeenCalled();
    expect(store.tokens).toHaveLength(0);

    await expect(
      authService.resendVerification(reg.user.id),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(
      authService.forgotPassword({ email: 'deferred@example.com' }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(
      authService.forgotPassword({ email: 'nonexistent@example.com' }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(mailMock.sendPasswordRecoveryOtp).not.toHaveBeenCalled();

    // Verification cannot be bypassed when no OTP exists
    await expect(
      authService.verifyEmail({ email: 'deferred@example.com', otp: '123456' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(store.users[0].emailVerified).toBe(false);
  });

  it('persists optional phone during registration and defaults to null when omitted', async () => {
    const withPhone = await authService.register(
      {
        email: 'phone@example.com',
        password: 'StrongPassword1!',
        firstName: 'Pat',
        lastName: 'Lee',
        phone: '+1 512-555-0199',
        role: 'BUSINESS_OWNER',
      },
      createMockReq(),
    );
    expect(withPhone.user.phone).toBe('+1 512-555-0199');

    const withoutPhone = await authService.register(
      {
        email: 'nophone@example.com',
        password: 'StrongPassword1!',
        firstName: 'Sam',
        lastName: 'Ray',
        role: 'CUSTOMER',
      },
      createMockReq(),
    );
    expect(withoutPhone.user.phone).toBeNull();
  });

  it('uses static OTP 123456 only for allowlisted test accounts in development while keeping HMAC hashing and expiry', async () => {
    const devAuthService = new AuthService(
      prismaMock as unknown as PrismaService,
      new JwtService({}),
      createConfigMock('development'),
      mailMock,
    );

    const har = await devAuthService.register(
      {
        email: 'har@yopmail.com',
        password: 'StrongPassword1!',
        firstName: 'Har',
        lastName: 'Kishor',
        role: 'CUSTOMER',
      },
      createMockReq(),
    );
    expect(mailMock.sendEmailVerificationOtp).toHaveBeenLastCalledWith(
      expect.objectContaining({ email: 'har@yopmail.com', otp: '123456' }),
    );
    // Stored hashed, never plaintext
    expect(store.tokens[0].tokenHash).not.toBe('123456');
    expect(store.tokens[0].tokenHash).toBe(
      hashEmailOtp(har.user.id, '123456', 'test-only-otp-hmac-secret-minimum-32-chars!'),
    );

    await devAuthService.forgotPassword({ email: 'har@yopmail.com' });
    expect(mailMock.sendPasswordRecoveryOtp).toHaveBeenLastCalledWith(
      expect.objectContaining({ email: 'har@yopmail.com', otp: '123456' }),
    );

    // Wrong OTP is still rejected even for allowlisted dev account
    await expect(
      devAuthService.verifyResetOtp({ email: 'har@yopmail.com', otp: '654321' }),
    ).rejects.toBeInstanceOf(BadRequestException);

    // Static OTP succeeds and is single-use
    const verified = await devAuthService.verifyResetOtp({
      email: 'har@yopmail.com',
      otp: '123456',
    });
    expect(verified.resetToken.length).toBeGreaterThanOrEqual(32);
    await expect(
      devAuthService.verifyResetOtp({ email: 'har@yopmail.com', otp: '123456' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('never uses static OTP in production even for allowlisted accounts', async () => {
    const prodAuthService = new AuthService(
      prismaMock as unknown as PrismaService,
      new JwtService({}),
      createConfigMock('production'),
      mailMock,
    );
    const seen = new Set<string>();
    for (let i = 0; i < 6; i += 1) {
      store.users = [];
      store.sessions = [];
      store.tokens = [];
      await prodAuthService.register(
        {
          email: 'peter@yopmail.com',
          password: 'StrongPassword1!',
          firstName: 'Peter',
          lastName: 'Test',
          role: 'BUSINESS_OWNER',
        },
        createMockReq(),
      );
      const issued = mailMock.sendEmailVerificationOtp.mock.calls.at(-1)?.[0].otp ?? '';
      expect(issued).toMatch(/^\d{6}$/);
      seen.add(issued);
    }
    expect(seen.size).toBeGreaterThan(1);
  });
});
