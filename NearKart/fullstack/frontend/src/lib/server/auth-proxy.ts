import { NextResponse, type NextRequest } from 'next/server';
import { siteConfig } from '@/config/site';
import { strings } from '@/config/strings';
import { forgetGrant, recallGrant, rememberGrant } from '@/lib/server/access-grants';
import {
  openRefreshToken,
  sealRefreshToken,
  SESSION_COOKIE,
  sessionCookieOptions,
  SessionSecretError,
} from '@/lib/server/session-cookie';
import type { AccessGrant } from '@/types/api';

/**
 * Same-origin auth endpoints (ADR-18 Option W1). They call the NestJS API on behalf of the browser,
 * keep the refresh token in an encrypted cookie, and remove it from everything they return. The
 * NestJS API itself stays Bearer/JSON only and never sees a cookie.
 */
interface AuthAction {
  /** Adds the stored refresh token to the body sent to the API. */
  sendsRefreshToken?: boolean;
  /** Ends the cookie after success, unless the reply carries a new refresh token. */
  endsSession?: boolean;
  forwardsBearer?: boolean;
}

const AUTH_ACTIONS: Readonly<Record<string, AuthAction>> = {
  login: {},
  register: {},
  /** Continues the session after a page load, and refreshes only when that is necessary. */
  session: { sendsRefreshToken: true },
  refresh: { sendsRefreshToken: true },
  logout: { sendsRefreshToken: true, endsSession: true },
  'logout-all': { endsSession: true, forwardsBearer: true },
  'change-password': { sendsRefreshToken: true, endsSession: true, forwardsBearer: true },
  'reset-password': { endsSession: true },
};

const UPSTREAM_TIMEOUT_MS = 20_000;
/** The statuses the API uses to say that the refresh token itself is not acceptable. */
const REFRESH_REJECTED_STATUSES = new Set([400, 401]);

interface UpstreamReply {
  status: number;
  payload: Record<string, unknown>;
  retryAfter: string | null;
}

function respond(
  status: number,
  payload: Record<string, unknown> | null,
  retryAfter: string | null = null,
): NextResponse {
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  if (retryAfter) {
    headers.set('Retry-After', retryAfter);
  }
  return payload === null
    ? new NextResponse(null, { status, headers })
    : NextResponse.json(payload, { status, headers });
}

function fail(status: number, message: string): NextResponse {
  return respond(status, {
    success: false,
    status,
    message,
    timestamp: new Date().toISOString(),
  });
}

/** CSRF defence next to SameSite=Lax: browsers always state where a POST came from. */
export function isSameOrigin(request: NextRequest): boolean {
  const source = request.headers.get('origin') ?? request.headers.get('referer');
  if (!source) {
    return false;
  }
  try {
    const url = new URL(source);
    return (
      url.origin === new URL(siteConfig.appUrl).origin || url.host === request.headers.get('host')
    );
  } catch {
    return false;
  }
}

function isAccessGrant(data: unknown): data is AccessGrant {
  const grant = data as Partial<AccessGrant> | null | undefined;
  return typeof grant?.accessToken === 'string' && typeof grant.expiresIn === 'number';
}

async function readBody(request: NextRequest): Promise<Record<string, unknown> | null> {
  const text = await request.text();
  if (!text) {
    return {};
  }
  try {
    const body: unknown = JSON.parse(text);
    return body && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

async function callApi(
  action: string,
  body: Record<string, unknown>,
  request: NextRequest,
  forwardsBearer: boolean,
): Promise<UpstreamReply> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  // The API records the device and limits sign-in attempts per client address.
  for (const name of ['user-agent', 'x-forwarded-for']) {
    const value = request.headers.get(name);
    if (value) {
      headers[name] = value;
    }
  }
  const authorization = request.headers.get('authorization');
  if (forwardsBearer && authorization) {
    headers.Authorization = authorization;
  }

  const apiOrigin = (process.env.API_ORIGIN ?? 'http://localhost:4000').replace(/\/+$/, '');
  const response = await fetch(`${apiOrigin}/api/v1/auth/${action}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  const payload: unknown = await response.json();
  if (!payload || typeof payload !== 'object') {
    throw new Error('The API returned an unexpected reply.');
  }
  return {
    status: response.status,
    payload: payload as Record<string, unknown>,
    retryAfter: response.headers.get('retry-after'),
  };
}

const inflightRefreshes = new Map<string, Promise<UpstreamReply>>();

/**
 * A page that reloads during a refresh asks again with the same cookie. Both requests share the one
 * rotation that is still running, so the single-use token is never sent twice. Nothing is kept once
 * the rotation has finished: a later request with an old token is still treated as reuse.
 */
function refreshOnce(refreshToken: string, request: NextRequest): Promise<UpstreamReply> {
  const running = inflightRefreshes.get(refreshToken);
  if (running) {
    return running;
  }
  const started = callApi('refresh', { refreshToken }, request, false).finally(() => {
    inflightRefreshes.delete(refreshToken);
  });
  inflightRefreshes.set(refreshToken, started);
  return started;
}

/** Takes the refresh token out of a reply, so it can be sealed in the cookie and nowhere else. */
function extractRefreshToken(payload: Record<string, unknown>): {
  refreshToken: string | null;
  safePayload: Record<string, unknown>;
} {
  const { data } = payload;
  if (!data || typeof data !== 'object' || !('refreshToken' in data)) {
    return { refreshToken: null, safePayload: payload };
  }
  const { refreshToken, ...safeData } = data as Record<string, unknown>;
  return {
    refreshToken: typeof refreshToken === 'string' ? refreshToken : null,
    safePayload: { ...payload, data: safeData },
  };
}

export async function handleAuthAction(
  request: NextRequest,
  actionName: string,
): Promise<NextResponse> {
  const action = Object.hasOwn(AUTH_ACTIONS, actionName) ? AUTH_ACTIONS[actionName] : undefined;
  if (!action) {
    return fail(404, strings.errors.requestFailed);
  }
  if (!isSameOrigin(request)) {
    return fail(403, strings.errors.requestFailed);
  }

  const clearCookie = (response: NextResponse): NextResponse => {
    response.cookies.set(SESSION_COOKIE, '', sessionCookieOptions(true));
    return response;
  };

  try {
    const isRefresh = actionName === 'refresh' || actionName === 'session';
    const storedToken = action.sendsRefreshToken
      ? openRefreshToken(request.cookies.get(SESSION_COOKIE)?.value)
      : null;
    if (!storedToken && (isRefresh || actionName === 'logout')) {
      // Nobody is signed in on this browser, which is not an error.
      return clearCookie(respond(204, null));
    }
    const remembered = storedToken && actionName === 'session' ? recallGrant(storedToken) : null;
    if (remembered) {
      return respond(200, {
        success: true,
        status: 200,
        message: 'OK',
        data: remembered,
        timestamp: new Date().toISOString(),
      });
    }

    const body = await readBody(request);
    if (!body) {
      return fail(400, strings.errors.requestFailed);
    }
    // Checked before the call, so a misconfigured server cannot create a session it cannot keep.
    sealRefreshToken('');

    const reply =
      isRefresh && storedToken
        ? await refreshOnce(storedToken, request)
        : await callApi(
            actionName,
            storedToken ? { ...body, refreshToken: storedToken } : body,
            request,
            action.forwardsBearer === true,
          );

    const { refreshToken, safePayload } = extractRefreshToken(reply.payload);
    const response = respond(reply.status, safePayload, reply.retryAfter);
    const succeeded = reply.status >= 200 && reply.status < 300;
    const isRejected = isRefresh && REFRESH_REJECTED_STATUSES.has(reply.status);

    if (storedToken && (succeeded || isRejected || actionName === 'logout')) {
      forgetGrant(storedToken);
    }

    if (succeeded && refreshToken) {
      if (isAccessGrant(safePayload.data)) {
        rememberGrant(refreshToken, safePayload.data);
      }
      response.cookies.set(SESSION_COOKIE, sealRefreshToken(refreshToken), sessionCookieOptions());
    } else if ((succeeded && action.endsSession) || actionName === 'logout' || isRejected) {
      clearCookie(response);
    }
    return response;
  } catch (error) {
    const misconfigured = error instanceof SessionSecretError;
    // Only the kind of failure is logged, never request data or tokens.
    console.error(
      `[auth-proxy] ${actionName} failed: ${misconfigured ? error.message : 'API unreachable or invalid reply'}`,
    );
    const response = fail(misconfigured ? 500 : 503, strings.errors.network);
    return actionName === 'logout' ? clearCookie(response) : response;
  }
}
