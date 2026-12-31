import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthTokenType, UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';
import type { Request, Response } from 'express';
import type { ValidatedEnv } from '../../src/config/env.validation';
import {
  ACCESS_COOKIE_NAME,
  EMAIL_OTP_MAX_ATTEMPTS,
  REFRESH_COOKIE_NAME,
  REFRESH_COOKIE_PATH,
} from '../../src/modules/auth/auth.constants';
import {
  hashEmailOtp,
  hashPasswordResetToken,
  hashRefreshToken,
} from '../../src/modules/auth/auth.crypto';
import type { AuthMailService } from '../../src/modules/auth/auth-mail.service';
import { AuthService } from '../../src/modules/auth/auth.service';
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
          if (!user) {
            throw new Error('User not found');
          }
          Object.assign(user, args.data);
          return { ...user };
        },
      ),
    },
    refreshSession: {
      create: jest.fn(async (args: { data: Partial<MockRefreshSession> }) => {
        const session: MockRefreshSession = {
          id: nextId('sess'),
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
          if (!session) {
            return null;
          }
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
          if (!session) {
            throw new Error('Session not found');
          }
          Object.assign(session, args.data);
          return { ...session };
        },
      ),
      updateMany: jest.fn(
        async (args: {
          where: {
            userId?: string;
            familyId?: string | { not: string };
            revokedAt?: null;
          };
          data: Partial<MockRefreshSession>;
        }) => {
          let count = 0;
          for (const session of store.sessions) {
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
      create: jest.fn(async (args: { data: Partial<MockAuthToken> }) => {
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
          if (!token) {
            return null;
          }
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
          if (!token) {
            throw new Error('Token not found');
          }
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

function createMockReq(cookies: Record<string, string> = {}): Request {
  return {
    cookies,
    headers: { 'user-agent': 'jest-test-agent' },
    ip: '127.0.0.1',
  } as unknown as Request;
}

interface CapturedCookie {
  name: string;
  value?: string;
  options: Record<string, unknown>;
}

function createMockRes() {
  const setCookies: CapturedCookie[] = [];
  const clearedCookies: CapturedCookie[] = [];
  const res = {
    cookie: jest.fn(),
    clearCookie: jest.fn(),
  };
  res.cookie.mockImplementation(
    (name: string, value: string, options: Record<string, unknown>) => {
      setCookies.push({ name, value, options });
      return res;
    },
  );
  res.clearCookie.mockImplementation((name: string, options: Record<string, unknown>) => {
    clearedCookies.push({ name, options });
    return res;
  });
  return { res: res as unknown as Response, setCookies, clearedCookies };
}

function createConfigMock(): ConfigService<ValidatedEnv, true> {
  const map: Record<string, unknown> = {
    JWT_ACCESS_EXPIRES_IN: '15m',
    REFRESH_TOKEN_EXPIRES_DAYS: 14,
    COOKIE_SECURE: false,
    COOKIE_DOMAIN: undefined,
    NODE_ENV: 'test',
    JWT_SECRET: 'unit-test-secret-minimum-32-chars!!',
  };
  return {
    get: jest.fn((key: string) => map[key]),
  } as unknown as ConfigService<ValidatedEnv, true>;
}

describe('AuthService & UsersService', () => {
  let store: MockStore;
  let prismaMock: ReturnType<typeof createFakePrisma>;
  let mailMock: jest.Mocked<AuthMailService>;
  let authService: AuthService;
  let usersService: UsersService;

  beforeEach(() => {
    store = { users: [], sessions: [], tokens: [] };
    prismaMock = createFakePrisma(store);
    mailMock = {
      sendEmailVerificationOtp: jest.fn().mockResolvedValue(undefined),
      sendPasswordResetLink: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<AuthMailService>;

    authService = new AuthService(
      prismaMock as unknown as PrismaService,
      new JwtService({}),
      createConfigMock(),
      mailMock,
    );
    usersService = new UsersService(prismaMock as unknown as PrismaService);
  });

  it('registers a user, hashes password with bcrypt, sets cookies, and sends OTP', async () => {
    const { res, setCookies } = createMockRes();
    const user = await authService.register(
      {
        email: 'Alice@Example.com',
        password: 'StrongPassword1!',
        firstName: 'Alice',
        lastName: 'Smith',
        role: 'CUSTOMER',
      },
      createMockReq(),
      res,
    );

    expect(user.email).toBe('alice@example.com');
    expect(user.emailVerified).toBe(false);
    expect(store.users[0].passwordHash).not.toBe('StrongPassword1!');
    expect(await bcrypt.compare('StrongPassword1!', store.users[0].passwordHash)).toBe(true);

    const refreshCookie = setCookies.find((c) => c.name === REFRESH_COOKIE_NAME);
    const accessCookie = setCookies.find((c) => c.name === ACCESS_COOKIE_NAME);
    expect(accessCookie?.options).toMatchObject({ httpOnly: true, sameSite: 'lax', path: '/' });
    expect(refreshCookie?.options).toMatchObject({
      httpOnly: true,
      sameSite: 'lax',
      path: REFRESH_COOKIE_PATH,
    });
    expect(mailMock.sendEmailVerificationOtp).toHaveBeenCalledTimes(1);
    // Raw refresh token must never be stored in DB.
    expect(store.sessions[0].tokenHash).not.toBe(refreshCookie?.value);
    expect(store.sessions[0].tokenHash).toBe(hashRefreshToken(refreshCookie!.value!));
  });

  it('rejects duplicate email registration with ConflictException', async () => {
    const { res } = createMockRes();
    await authService.register(
      {
        email: 'dup@example.com',
        password: 'StrongPassword1!',
        firstName: 'A',
        lastName: 'B',
        role: 'CUSTOMER',
      },
      createMockReq(),
      res,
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
        createMockRes().res,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('logs in valid users and rejects bad credentials or inactive accounts', async () => {
    await authService.register(
      {
        email: 'bob@example.com',
        password: 'StrongPassword1!',
        firstName: 'Bob',
        lastName: 'Jones',
        role: 'BUSINESS_OWNER',
      },
      createMockReq(),
      createMockRes().res,
    );

    const loginRes = createMockRes();
    const loggedIn = await authService.login(
      { email: 'bob@example.com', password: 'StrongPassword1!' },
      createMockReq(),
      loginRes.res,
    );
    expect(loggedIn.role).toBe(UserRole.BUSINESS_OWNER);
    expect(loginRes.setCookies).toHaveLength(2);

    await expect(
      authService.login(
        { email: 'bob@example.com', password: 'WrongPassword!' },
        createMockReq(),
        createMockRes().res,
      ),
    ).rejects.toThrow('Invalid email or password.');

    await expect(
      authService.login(
        { email: 'missing@example.com', password: 'WrongPassword!' },
        createMockReq(),
        createMockRes().res,
      ),
    ).rejects.toThrow('Invalid email or password.');

    store.users[0].isActive = false;
    await expect(
      authService.login(
        { email: 'bob@example.com', password: 'StrongPassword1!' },
        createMockReq(),
        createMockRes().res,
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
      createMockRes().res,
    );

    // 4 wrong attempts stay open, 5th locks the token (sets usedAt).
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

    // Resend fresh OTP and verify successfully.
    await authService.resendVerification(store.users[0].id);
    const verified = await authService.verifyEmail({
      email: 'otp@example.com',
      otp: '123456',
    });
    expect(verified.message).toBe('Email verified successfully.');
    expect(store.users[0].emailVerified).toBe(true);

    // Subsequent verify reports already verified idempotently.
    const again = await authService.verifyEmail({
      email: 'otp@example.com',
      otp: '123456',
    });
    expect(again.message).toBe('Email is already verified.');
  });

  it('rejects expired OTP tokens', async () => {
    await authService.register(
      {
        email: 'exp@example.com',
        password: 'StrongPassword1!',
        firstName: 'Dan',
        lastName: 'Kim',
        role: 'CUSTOMER',
      },
      createMockReq(),
      createMockRes().res,
    );
    store.tokens[0].expiresAt = new Date(Date.now() - 1000);

    await expect(
      authService.verifyEmail({ email: 'exp@example.com', otp: '123456' }),
    ).rejects.toThrow('expired');
  });

  it('rotates refresh tokens and revokes entire family on reuse detection', async () => {
    const regRes = createMockRes();
    await authService.register(
      {
        email: 'rot@example.com',
        password: 'StrongPassword1!',
        firstName: 'Eve',
        lastName: 'Ng',
        role: 'CUSTOMER',
      },
      createMockReq(),
      regRes.res,
    );
    const originalRefresh = regRes.setCookies.find((c) => c.name === REFRESH_COOKIE_NAME)!.value!;

    // First refresh rotates cleanly.
    const ref1 = createMockRes();
    await authService.refresh(createMockReq({ [REFRESH_COOKIE_NAME]: originalRefresh }), ref1.res);
    const rotatedRefresh = ref1.setCookies.find((c) => c.name === REFRESH_COOKIE_NAME)!.value!;
    expect(rotatedRefresh).not.toBe(originalRefresh);
    expect(store.sessions[0].replacedBySessionId).toBe(store.sessions[1].id);

    // Presenting old refresh token triggers reuse detection and revokes entire family.
    const reuseRes = createMockRes();
    await expect(
      authService.refresh(createMockReq({ [REFRESH_COOKIE_NAME]: originalRefresh }), reuseRes.res),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(store.sessions[0].revokedReason).toBe('TOKEN_REUSE_DETECTED');
    expect(store.sessions[1].revokedReason).toBe('TOKEN_REUSE_DETECTED');
    expect(reuseRes.clearedCookies.length).toBeGreaterThanOrEqual(2);
  });

  it('allows logout with only nk_refresh and logout-all revokes every family', async () => {
    const reg = createMockRes();
    await authService.register(
      {
        email: 'out@example.com',
        password: 'StrongPassword1!',
        firstName: 'Fay',
        lastName: 'Wu',
        role: 'CUSTOMER',
      },
      createMockReq(),
      reg.res,
    );
    const refresh1 = reg.setCookies.find((c) => c.name === REFRESH_COOKIE_NAME)!.value!;

    // Second device login
    await authService.login(
      { email: 'out@example.com', password: 'StrongPassword1!' },
      createMockReq(),
      createMockRes().res,
    );

    const outRes = createMockRes();
    await authService.logout(createMockReq({ [REFRESH_COOKIE_NAME]: refresh1 }), outRes.res);
    expect(store.sessions[0].revokedReason).toBe('USER_LOGOUT');
    expect(store.sessions[1].revokedAt).toBeNull();
    expect(outRes.clearedCookies.length).toBe(2);

    await authService.logoutAll(store.users[0].id, createMockRes().res);
    expect(store.sessions[1].revokedReason).toBe('LOGOUT_ALL');
  });

  it('handles forgot-password without enumeration and reset-password revokes all sessions', async () => {
    const missing = await authService.forgotPassword({ email: 'nobody@example.com' });
    expect(missing.message).toMatch(/If an active account matches/);
    expect(mailMock.sendPasswordResetLink).not.toHaveBeenCalled();

    await authService.register(
      {
        email: 'reset@example.com',
        password: 'OldPassword1!',
        firstName: 'Gina',
        lastName: 'Ray',
        role: 'CUSTOMER',
      },
      createMockReq(),
      createMockRes().res,
    );

    const ok = await authService.forgotPassword({ email: 'reset@example.com' });
    expect(ok.message).toBe(missing.message);
    expect(mailMock.sendPasswordResetLink).toHaveBeenCalledTimes(1);

    const rawResetToken = mailMock.sendPasswordResetLink.mock.calls[0][0].rawToken;
    expect(store.tokens.find((t) => t.type === AuthTokenType.PASSWORD_RESET)?.tokenHash).toBe(
      hashPasswordResetToken(rawResetToken),
    );

    await authService.resetPassword(
      { token: rawResetToken, newPassword: 'NewPassword2!' },
      createMockRes().res,
    );
    expect(store.sessions[0].revokedReason).toBe('PASSWORD_RESET');
    expect(store.users[0].passwordChangedAt).not.toBeNull();

    // Token is single-use.
    await expect(
      authService.resetPassword(
        { token: rawResetToken, newPassword: 'AnotherPassword3!' },
        createMockRes().res,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    // New password works.
    await expect(
      authService.login(
        { email: 'reset@example.com', password: 'NewPassword2!' },
        createMockReq(),
        createMockRes().res,
      ),
    ).resolves.toMatchObject({ email: 'reset@example.com' });
  });

  it('change-password keeps current family rotated and revokes other families', async () => {
    const dev1 = createMockRes();
    await authService.register(
      {
        email: 'chg@example.com',
        password: 'Password1!',
        firstName: 'Hank',
        lastName: 'Yu',
        role: 'CUSTOMER',
      },
      createMockReq(),
      dev1.res,
    );
    const dev1Refresh = dev1.setCookies.find((c) => c.name === REFRESH_COOKIE_NAME)!.value!;

    // Device 2
    await authService.login(
      { email: 'chg@example.com', password: 'Password1!' },
      createMockReq(),
      createMockRes().res,
    );

    const changeRes = createMockRes();
    await authService.changePassword(
      store.users[0].id,
      { currentPassword: 'Password1!', newPassword: 'Password2!' },
      createMockReq({ [REFRESH_COOKIE_NAME]: dev1Refresh }),
      changeRes.res,
    );

    expect(store.sessions[0].replacedBySessionId).toBe(store.sessions[2].id);
    expect(store.sessions[1].revokedReason).toBe('PASSWORD_CHANGED_OTHER_SESSIONS');
    expect(store.sessions[2].revokedAt).toBeNull();
    expect(changeRes.setCookies).toHaveLength(2);

    // Without refresh cookie, revokes all sessions.
    const noCookieRes = createMockRes();
    await authService.changePassword(
      store.users[0].id,
      { currentPassword: 'Password2!', newPassword: 'Password3!' },
      createMockReq(),
      noCookieRes.res,
    );
    expect(store.sessions[2].revokedReason).toBe('PASSWORD_CHANGED');
    expect(noCookieRes.clearedCookies).toHaveLength(2);
  });

  it('updates whitelisted user profile fields only', async () => {
    const user = await authService.register(
      {
        email: 'prof@example.com',
        password: 'Password1!',
        firstName: 'Iris',
        lastName: 'Cole',
        role: 'CUSTOMER',
      },
      createMockReq(),
      createMockRes().res,
    );

    // Verify stored OTP hash matches helper.
    expect(store.tokens[0].tokenHash).toBe(hashEmailOtp(user.id, '123456'));

    const updated = await usersService.updateMyProfile(user.id, {
      firstName: 'Irene',
      phone: '+15125550101',
    });
    expect(updated.firstName).toBe('Irene');
    expect(updated.lastName).toBe('Cole');
    expect(updated.phone).toBe('+15125550101');
  });
});
