import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { CsrfOriginGuard } from '../../src/common/guards/csrf-origin.guard';
import type { ValidatedEnv } from '../../src/config/env.validation';

function makeContext(opts: {
  method: string;
  headers?: Record<string, string>;
  cookies?: Record<string, string>;
}): ExecutionContext {
  const req = {
    method: opts.method,
    headers: opts.headers ?? {},
    cookies: opts.cookies ?? {},
  };

  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as unknown as ExecutionContext;
}

function makeGuard(skipCsrf = false): CsrfOriginGuard {
  const reflector = {
    getAllAndOverride: jest.fn().mockReturnValue(skipCsrf),
  } as unknown as Reflector;

  const configService = {
    get: jest.fn().mockReturnValue(['http://localhost:3000']),
  } as unknown as ConfigService<ValidatedEnv, true>;

  return new CsrfOriginGuard(reflector, configService);
}

describe('CsrfOriginGuard', () => {
  it('allows safe HTTP methods without Origin header', () => {
    const guard = makeGuard();
    expect(guard.canActivate(makeContext({ method: 'GET' }))).toBe(true);
    expect(guard.canActivate(makeContext({ method: 'HEAD' }))).toBe(true);
    expect(guard.canActivate(makeContext({ method: 'OPTIONS' }))).toBe(true);
  });

  it('allows routes marked with @SkipCsrf()', () => {
    const guard = makeGuard(true);
    expect(guard.canActivate(makeContext({ method: 'POST' }))).toBe(true);
  });

  it('allows mutating requests from an allowlisted Origin', () => {
    const guard = makeGuard();
    const ctx = makeContext({
      method: 'POST',
      headers: { origin: 'http://localhost:3000' },
      cookies: { nk_access: 'token' },
    });
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('allows mutating requests using Referer fallback when Origin is absent', () => {
    const guard = makeGuard();
    const ctx = makeContext({
      method: 'PATCH',
      headers: { referer: 'http://localhost:3000/dashboard' },
      cookies: { nk_access: 'token' },
    });
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('rejects mutating requests from disallowed Origin with 403', () => {
    const guard = makeGuard();
    const ctx = makeContext({
      method: 'POST',
      headers: { origin: 'https://evil.example' },
      cookies: { nk_access: 'token' },
    });
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('rejects mutating cookie requests missing Origin and Referer', () => {
    const guard = makeGuard();
    const ctx = makeContext({
      method: 'DELETE',
      cookies: { nk_refresh: 'refresh-token' },
    });
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('allows Bearer-only mutating requests without auth cookies', () => {
    const guard = makeGuard();
    const ctx = makeContext({
      method: 'POST',
      headers: { authorization: 'Bearer test-jwt' },
    });
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('enforces Origin when both Bearer header and auth cookie are attached', () => {
    const guard = makeGuard();
    const ctx = makeContext({
      method: 'POST',
      headers: { authorization: 'Bearer test-jwt' },
      cookies: { nk_access: 'token' },
    });
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });
});
