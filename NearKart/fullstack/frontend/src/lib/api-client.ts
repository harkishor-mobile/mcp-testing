import { siteConfig } from '@/config/site';
import { strings } from '@/config/strings';
import { tokenManager } from '@/lib/token-manager';
import type {
  ApiErrorResponse,
  ApiSuccessResponse,
  AuthTokenPair,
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

const NO_REFRESH_PATHS = new Set<string>([
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/logout',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/verify-email',
]);

type RefreshOutcome =
  | { kind: 'refreshed' }
  /** The session is over: the backend rejected the token, or the user signed out meanwhile. */
  | { kind: 'ended' }
  /** Network failure, throttling or a server error. The session may still be valid. */
  | { kind: 'unavailable'; error: unknown };

/** The only statuses `/auth/refresh` uses to say that the token itself is not acceptable. */
const REFRESH_REJECTED_STATUSES = new Set<number>([400, 401]);

let inflightRefreshPromise: Promise<RefreshOutcome> | null = null;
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

async function executeRefresh(refreshToken: string): Promise<RefreshOutcome> {
  // A sign-out or a new sign-in during the request makes its result obsolete.
  const sessionId = tokenManager.getSessionId();
  const isCurrentSession = () => tokenManager.getSessionId() === sessionId;

  try {
    const response = await fetch(`${siteConfig.apiBaseUrl}/auth/refresh`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refreshToken }),
      credentials: 'omit',
    });

    const data = await parseEnvelope<AuthTokenPair>(response);
    if (!data?.accessToken || !data?.refreshToken) {
      throw new ApiClientError(response.status, strings.errors.invalidResponse);
    }

    if (!isCurrentSession()) {
      revokeObsoleteSession(data.refreshToken);
      return { kind: 'ended' };
    }

    tokenManager.setTokens(data);
    return { kind: 'refreshed' };
  } catch (error) {
    if (!isCurrentSession()) {
      return { kind: 'ended' };
    }
    if (error instanceof ApiClientError && REFRESH_REJECTED_STATUSES.has(error.status)) {
      tokenManager.clearTokens();
      authFailureHandler?.();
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

/** Ends a session whose tokens arrived after the user had already signed out. */
function revokeObsoleteSession(refreshToken: string): void {
  void api.post('/auth/logout', { refreshToken }, { skipAuth: true }).catch(() => undefined);
}

/**
 * Single-flight refresh queue: concurrent 401 responses await the exact same
 * POST /api/v1/auth/refresh call so rotated tokens are never reused.
 */
function refreshTokensSingleFlight(refreshToken: string): Promise<RefreshOutcome> {
  if (!inflightRefreshPromise) {
    inflightRefreshPromise = executeRefresh(refreshToken).finally(() => {
      inflightRefreshPromise = null;
    });
  }
  return inflightRefreshPromise;
}

/**
 * Centralized fetch wrapper for the NearKart NestJS API (ADR-17 + ADR-18).
 * - Unwraps `{ success, message, status, data, timestamp }`.
 * - Preserves empty bodies for HTTP 204.
 * - Sends `Authorization: Bearer <accessToken>` strictly from JS memory.
 * - Never sends or relies on cookies (`credentials: 'omit'`).
 * - Retries eligible 401 responses once after single-flight token refresh.
 * - Keeps the session when a refresh fails for a temporary reason, so a later call can retry.
 */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const normalizedFull = path.startsWith('/') ? path : `/${path}`;
  const baseRoute = normalizePath(normalizedFull);
  const url = `${siteConfig.apiBaseUrl}${normalizedFull}`;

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
    response = await fetch(url, {
      ...options,
      headers,
      body: requestBody,
      credentials: 'omit',
    });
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

  const refreshToken = tokenManager.getRefreshToken();
  const canAttemptRefresh =
    response.status === 401 &&
    !options.skipAuth &&
    !options._isRetry &&
    !NO_REFRESH_PATHS.has(baseRoute) &&
    sessionId === tokenManager.getSessionId() &&
    refreshToken !== null;

  if (canAttemptRefresh) {
    // Another request may have rotated the tokens while this one was on its way.
    const alreadyRotated = accessToken !== null && accessToken !== tokenManager.getAccessToken();
    const outcome: RefreshOutcome = alreadyRotated
      ? { kind: 'refreshed' }
      : await refreshTokensSingleFlight(refreshToken);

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

/** Backwards-compatible token helpers delegating to the centralized tokenManager. */
export const getAccessToken = () => tokenManager.getAccessToken();
export const getRefreshToken = () => tokenManager.getRefreshToken();
export const setInMemoryTokens = (tokens: AuthTokenPair) => tokenManager.setTokens(tokens);
export const clearInMemoryTokens = () => tokenManager.clearTokens();
