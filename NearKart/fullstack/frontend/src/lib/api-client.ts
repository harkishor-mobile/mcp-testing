import { siteConfig } from '@/config/site';
import type {
  ApiErrorResponse,
  ApiSuccessResponse,
  AuthTokenPair,
  ValidationErrorItem,
} from '@/types/api';

/**
 * Strict ADR-18 Option W2 in-memory token store.
 * Tokens are NEVER persisted to localStorage, sessionStorage, IndexedDB, or cookies.
 * Hard page reload clears memory and requires signing in again.
 */
let inMemoryTokens: AuthTokenPair | null = null;

export function setInMemoryTokens(tokens: AuthTokenPair): void {
  inMemoryTokens = { ...tokens };
}

export function getAccessToken(): string | null {
  return inMemoryTokens?.accessToken ?? null;
}

export function getRefreshToken(): string | null {
  return inMemoryTokens?.refreshToken ?? null;
}

export function clearInMemoryTokens(): void {
  inMemoryTokens = null;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly errors: ValidationErrorItem[];

  constructor(status: number, message: string, errors: ValidationErrorItem[] = []) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.errors = errors;
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body' | 'headers'> {
  body?: unknown;
  headers?: Record<string, string>;
  skipAuth?: boolean;
}

/**
 * Centralized fetch wrapper for the NearKart NestJS API (ADR-17 + ADR-18).
 * - Unwraps `{ success, message, status, data, timestamp }`.
 * - Leaves HTTP 204 No Content bodies empty.
 * - Attaches `Authorization: Bearer <accessToken>` from JS memory when present.
 * - Never sends cookies (`credentials: 'omit'`).
 * - Full single-flight refresh lifecycle is wired in NK-10.
 */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${siteConfig.apiBaseUrl}${normalizedPath}`;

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

  if (!options.skipAuth) {
    const token = getAccessToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const response = await fetch(url, {
    ...options,
    headers,
    body: requestBody,
    credentials: 'omit',
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = (await response.json().catch(() => null)) as
    | ApiSuccessResponse<T>
    | ApiErrorResponse
    | null;

  if (!response.ok || !payload || payload.success === false) {
    const status = payload?.status ?? response.status;
    const message = payload?.message ?? 'An unexpected error occurred. Please try again.';
    const errors = payload && 'errors' in payload && Array.isArray(payload.errors)
      ? payload.errors
      : [];
    throw new ApiClientError(status, message, errors);
  }

  return payload.data;
}
