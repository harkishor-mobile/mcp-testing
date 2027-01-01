import { siteConfig } from '@/config/site';
import { strings } from '@/config/strings';
import { announceSessionChange, withSessionLock, type SessionChange } from '@/lib/session-sync';
import { tokenManager } from '@/lib/token-manager';
import type {
  AccessGrant,
  ApiErrorResponse,
  ApiSuccessResponse,
  ValidationErrorItem,
} from '@/types/api';

export class ApiClientError extends Error {
  readonly status: number;
  readonly errors: ValidationErrorItem[];
  readonly isNetworkError: boolean;
  readonly retryAfterSeconds: number | null;

  constructor(
    status: number,
    message: string,
    errors: ValidationErrorItem[] = [],
    isNetworkError = false,
    retryAfterSeconds: number | null = null,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.errors = errors;
    this.isNetworkError = isNetworkError;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body' | 'headers'> {
  body?: unknown;
  headers?: Record<string, string>;
  skipAuth?: boolean;
  /** Internal flag preventing infinite 401 refresh loops. */
  _isRetry?: boolean;
}

/**
 * Auth calls that create, replace or end the session. They go to the Next.js server, which keeps
 * the refresh token in an encrypted HttpOnly cookie (ADR-18 Option W1). The value is what the other
 * tabs have to know after a success.
 */
const SESSION_ROUTES: Readonly<Record<string, SessionChange | null>> = {
  '/auth/login': 'signed-in',
  '/auth/register': 'signed-in',
  '/auth/session': null,
  '/auth/refresh': null,
  '/auth/change-password': null,
  '/auth/logout': 'signed-out',
  '/auth/logout-all': 'signed-out',
  '/auth/reset-password': 'signed-out',
};

const NO_REFRESH_PATHS = new Set<string>([
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/logout',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/verify-email',
]);

export type RefreshOutcome =
  | { kind: 'refreshed' }
  /** The session is over: the backend rejected the token, or the user signed out meanwhile. */
  | { kind: 'ended' }
  /** Network failure, throttling or a server error. The session may still be valid. */
  | { kind: 'unavailable'; error: unknown };

/** The only statuses `/auth/refresh` uses to say that the token itself is not acceptable. */
const REFRESH_REJECTED_STATUSES = new Set<number>([400, 401]);

let inflightRefresh: { sessionId: number; promise: Promise<RefreshOutcome> } | null = null;
let authFailureHandler: (() => void) | null = null;

/**
 * Registers the AuthProvider callback fired once when the backend rejects the session
 * so state is cleared and the user is redirected to sign in.
 */
export function setAuthFailureHandler(handler: (() => void) | null): void {
  authFailureHandler = handler;
}

export function withIdempotencyKey(key: string): Record<string, string> {
  return { 'Idempotency-Key': key };
}

function normalizePath(path: string): string {
  const withSlash = path.startsWith('/') ? path : `/${path}`;
  return withSlash.split('?')[0] ?? withSlash;
}

async function parseEnvelope<T>(response: Response): Promise<T> {
  if (response.status === 204) {
    return undefined as T;
  }

  let payload: ApiSuccessResponse<T> | ApiErrorResponse | null = null;
  try {
    const raw: unknown = await response.json();
    if (raw && typeof raw === 'object' && 'success' in raw) {
      payload = raw as ApiSuccessResponse<T> | ApiErrorResponse;
    }
  } catch {
    payload = null;
  }

  if (!response.ok || !payload || payload.success === false) {
    const status = payload?.status ?? response.status;
    const message =
      payload?.message ??
      (response.ok
        ? strings.errors.invalidResponse
        : strings.errors.requestFailed);
    const errors =
      payload && 'errors' in payload && Array.isArray(payload.errors)
        ? payload.errors
        : [];
    const retryAfterHeader = response.headers.get('retry-after');
    const parsedRetryAfter =
      retryAfterHeader !== null && /^\d+(\.\d+)?$/.test(retryAfterHeader.trim())
        ? Number(retryAfterHeader.trim())
        : null;
    throw new ApiClientError(status, message, errors, false, parsedRetryAfter);
  }

  return payload.data;
}

/** Sends a request to the Next.js session routes, one at a time across all tabs. */
function fetchSessionRoute(path: string, init: RequestInit): Promise<Response> {
  return withSessionLock(async () => {
    const response = await fetch(`/api${path}`, {
      ...init,
      credentials: 'same-origin',
      // Lets a reply that replaces the cookie arrive even when the page is reloaded meanwhile.
      keepalive: true,
    });
    const change = SESSION_ROUTES[path];
    if (response.ok && change) {
      // Inside the lock, so the other tabs hear about it before they use the new cookie.
      announceSessionChange(change);
    }
    return response;
  });
}

async function executeRefresh(): Promise<RefreshOutcome> {
  // A sign-out or a new sign-in during the request makes its result obsolete.
  const sessionId = tokenManager.getSessionId();
  const isCurrentSession = () => tokenManager.getSessionId() === sessionId;

  try {
    // A page load continues the session; a rejected access token always needs a real refresh.
    const path = tokenManager.hasTokens() ? '/auth/refresh' : '/auth/session';
    const response = await fetchSessionRoute(path, {
      method: 'POST',
      headers: { Accept: 'application/json' },
    });
    // 204: this browser holds no session.
    const data = await parseEnvelope<AccessGrant | undefined>(response);
    if (!isCurrentSession()) {
      return { kind: 'ended' };
    }
    if (response.status === 204) {
      endSession();
      return { kind: 'ended' };
    }
    if (!data?.accessToken) {
      throw new ApiClientError(response.status, strings.errors.invalidResponse);
    }

    tokenManager.setTokens(data);
    return { kind: 'refreshed' };
  } catch (error) {
    if (!isCurrentSession()) {
      return { kind: 'ended' };
    }
    if (error instanceof ApiClientError && REFRESH_REJECTED_STATUSES.has(error.status)) {
      endSession();
      return { kind: 'ended' };
    }
    return {
      kind: 'unavailable',
      error:
        error instanceof ApiClientError
          ? error
          : new ApiClientError(0, strings.errors.network, [], true),
    };
  }
}

/** Reports an expired session only to a user who was signed in on this page. */
function endSession(): void {
  const wasSignedIn = tokenManager.hasTokens();
  tokenManager.clearTokens();
  if (wasSignedIn) {
    authFailureHandler?.();
  }
}

/**
 * Single-flight refresh queue: concurrent 401 responses await the exact same
 * POST /api/auth/refresh call. A page load uses it too, to continue the session from the cookie.
 */
export function refreshSession(): Promise<RefreshOutcome> {
  const sessionId = tokenManager.getSessionId();
  if (inflightRefresh?.sessionId === sessionId) {
    return inflightRefresh.promise;
  }
  const promise = executeRefresh().finally(() => {
    if (inflightRefresh?.promise === promise) {
      inflightRefresh = null;
    }
  });
  inflightRefresh = { sessionId, promise };
  return promise;
}

/**
 * Centralized fetch wrapper for the NearKart NestJS API (ADR-17 + ADR-18).
 * - Unwraps `{ success, message, status, data, timestamp }`.
 * - Preserves empty bodies for HTTP 204.
 * - Sends `Authorization: Bearer <accessToken>` strictly from JS memory.
 * - Never sends cookies to the API (`credentials: 'omit'`); only the same-origin session routes use one.
 * - Retries eligible 401 responses once after single-flight token refresh.
 * - Keeps the session when a refresh fails for a temporary reason, so a later call can retry.
 */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const normalizedFull = path.startsWith('/') ? path : `/${path}`;
  const baseRoute = normalizePath(normalizedFull);
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...options.headers,
  };

  let requestBody: BodyInit | undefined;
  if (options.body instanceof FormData) {
    requestBody = options.body;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    requestBody = JSON.stringify(options.body);
  }

  const sessionId = tokenManager.getSessionId();
  const accessToken = options.skipAuth ? null : tokenManager.getAccessToken();
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  let response: Response;
  try {
    const init: RequestInit = { ...options, headers, body: requestBody };
    response = Object.hasOwn(SESSION_ROUTES, baseRoute)
      ? await fetchSessionRoute(baseRoute, init)
      : await fetch(`${siteConfig.apiBaseUrl}${normalizedFull}`, { ...init, credentials: 'omit' });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new ApiClientError(
      0,
      strings.errors.network,
      [],
      true,
    );
  }

  const canAttemptRefresh =
    response.status === 401 &&
    !options.skipAuth &&
    !options._isRetry &&
    !NO_REFRESH_PATHS.has(baseRoute) &&
    sessionId === tokenManager.getSessionId() &&
    tokenManager.hasTokens();

  if (canAttemptRefresh) {
    // Another request may have rotated the tokens while this one was on its way.
    const alreadyRotated = accessToken !== null && accessToken !== tokenManager.getAccessToken();
    const outcome: RefreshOutcome = alreadyRotated
      ? { kind: 'refreshed' }
      : await refreshSession();

    if (outcome.kind === 'refreshed') {
      return apiRequest<T>(path, { ...options, _isRetry: true });
    }
    if (outcome.kind === 'unavailable') {
      throw outcome.error;
    }
    throw new ApiClientError(401, strings.errors.sessionExpired);
  }

  return parseEnvelope<T>(response);
}

export const api = {
  get: <T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'POST', body }),
  patch: <T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'PATCH', body }),
  put: <T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'PUT', body }),
  delete: <T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ) => apiRequest<T>(path, { ...options, method: 'DELETE', body }),
};
