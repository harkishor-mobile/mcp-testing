import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { SKIP_CSRF_KEY } from '../decorators/skip-csrf.decorator';
import type { ValidatedEnv } from '../../config/env.validation';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const AUTH_COOKIE_NAMES = ['nk_access', 'nk_refresh'];

/**
 * Mandatory ADR-07 / NEW-10 CSRF guard:
 * Validates Origin (or fallback Referer origin) against ALLOWED_ORIGINS
 * on all state-changing requests (POST/PUT/PATCH/DELETE), except:
 * - routes decorated with @SkipCsrf() (e.g., Stripe raw-body webhooks)
 * - requests carrying Authorization: Bearer without any auth cookies
 *
 * X-CSRF-Token double-submit headers are intentionally NOT required for MVP.
 */
@Injectable()
export class CsrfOriginGuard implements CanActivate {
  private readonly allowedOrigins: Set<string>;

  constructor(
    private readonly reflector: Reflector,
    private readonly configService: ConfigService<ValidatedEnv, true>,
  ) {
    const origins = this.configService.get('ALLOWED_ORIGINS_LIST', { infer: true });
    this.allowedOrigins = new Set(origins);
  }

  canActivate(context: ExecutionContext): boolean {
    const skipCsrf = this.reflector.getAllAndOverride<boolean>(SKIP_CSRF_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (skipCsrf) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(request.method.toUpperCase())) {
      return true;
    }

    const cookies = (request.cookies ?? {}) as Record<string, unknown>;
    const hasAuthCookie = AUTH_COOKIE_NAMES.some(
      (name) => typeof cookies[name] === 'string' && cookies[name].length > 0,
    );
    const authHeader = request.headers.authorization;
    const hasBearerToken =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ');

    if (hasBearerToken && !hasAuthCookie) {
      return true;
    }

    const candidateOrigin = this.extractRequestOrigin(request);
    if (!candidateOrigin || !this.allowedOrigins.has(candidateOrigin)) {
      throw new ForbiddenException('CSRF validation failed: origin is not allowed.');
    }

    return true;
  }

  private extractRequestOrigin(request: Request): string | null {
    const originHeader = request.headers.origin;
    if (typeof originHeader === 'string' && originHeader.trim().length > 0) {
      return originHeader.trim().replace(/\/+$/, '');
    }

    const refererHeader = request.headers.referer;
    if (typeof refererHeader === 'string' && refererHeader.trim().length > 0) {
      try {
        return new URL(refererHeader).origin;
      } catch {
        return null;
      }
    }

    return null;
  }
}
