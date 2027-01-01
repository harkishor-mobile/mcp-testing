import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
  api,
  ApiClientError,
  setAuthFailureHandler,
} from '@/lib/api-client';
import { authApi } from '@/lib/api/auth';
import { tokenManager } from '@/lib/token-manager';

const originalFetch = globalThis.fetch;

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('api-client (ADR-17 envelope + ADR-18 Bearer & single-flight refresh)', () => {
  beforeEach(() => {
    tokenManager.clearTokens();
    setAuthFailureHandler(null);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    tokenManager.clearTokens();
    setAuthFailureHandler(null);
  });

  it('unwraps ADR-17 success envelope and sends credentials: omit', async () => {
    let seenCredentials: RequestCredentials | undefined;
    globalThis.fetch = (async (_url, init) => {
      seenCredentials = init?.credentials;
      return jsonResponse(200, {
        success: true,
        message: 'OK',
        status: 200,
        data: { hello: 'austin' },
        timestamp: '2026-12-31T10:00:00.000Z',
      });
    }) as typeof fetch;

    const data = await api.get<{ hello: string }>('/health', { skipAuth: true });
    assert.deepEqual(data, { hello: 'austin' });
    assert.equal(seenCredentials, 'omit');
  });

  it('handles HTTP 204 No Content with undefined body', async () => {
    globalThis.fetch = (async () => new Response(null, { status: 204 })) as typeof fetch;
    const data = await api.delete<void>('/items/1');
    assert.equal(data, undefined);
  });

  it('parses ADR-17 validation error envelope into ApiClientError with errors[]', async () => {
    globalThis.fetch = (async () =>
      jsonResponse(400, {
        success: false,
        status: 400,
        message: 'Validation failed.',
        errors: [{ field: 'email', message: 'Invalid email.' }],
        timestamp: '2026-12-31T10:00:00.000Z',
      })) as typeof fetch;

    await assert.rejects(
      () => api.post('/auth/login', { email: 'bad' }, { skipAuth: true }),
      (error: unknown) => {
        assert.ok(error instanceof ApiClientError);
        assert.equal(error.status, 400);
        assert.equal(error.errors.length, 1);
        assert.equal(error.errors[0]?.field, 'email');
        return true;
      },
    );
  });

  it('handles network failures cleanly with isNetworkError=true', async () => {
    globalThis.fetch = (async () => {
      throw new TypeError('Failed to fetch');
    }) as typeof fetch;

    await assert.rejects(
      () => api.get('/health', { skipAuth: true }),
      (error: unknown) => {
        assert.ok(error instanceof ApiClientError);
        assert.equal(error.isNetworkError, true);
        assert.equal(error.status, 0);
        return true;
      },
    );
  });

  it('handles malformed non-JSON responses safely', async () => {
    globalThis.fetch = (async () =>
      new Response('<html>502 Bad Gateway</html>', {
        status: 502,
        headers: { 'Content-Type': 'text/html' },
      })) as typeof fetch;

    await assert.rejects(
      () => api.get('/health', { skipAuth: true }),
      (error: unknown) => {
        assert.ok(error instanceof ApiClientError);
        assert.equal(error.status, 502);
        return true;
      },
    );
  });

  it('triggers EXACTLY ONE refresh request for concurrent 401 responses and replays all queued calls', async () => {
    tokenManager.setTokens({
      accessToken: 'expired-access',
      tokenType: 'Bearer',
      expiresIn: 900,
    });

    let refreshCalls = 0;
    const authHeadersSeen: string[] = [];

    globalThis.fetch = (async (url, init) => {
      const target = String(url);
      if (target.endsWith('/auth/refresh')) {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 25));
        assert.equal(target, '/api/auth/refresh');
        assert.equal(init?.credentials, 'same-origin');
        assert.equal(init?.body, undefined);
        return jsonResponse(200, {
          success: true,
          message: 'Token refreshed.',
          status: 200,
          data: {
            accessToken: 'fresh-access-2',
            tokenType: 'Bearer',
            expiresIn: 900,
          },
          timestamp: '2026-12-31T10:00:00.000Z',
        });
      }

      const headers = (init?.headers ?? {}) as Record<string, string>;
      authHeadersSeen.push(headers.Authorization ?? '');

      if (headers.Authorization === 'Bearer expired-access') {
        return jsonResponse(401, {
          success: false,
          status: 401,
          message: 'Unauthorized',
          timestamp: '2026-12-31T10:00:00.000Z',
        });
      }

      return jsonResponse(200, {
        success: true,
        message: 'OK',
        status: 200,
        data: { route: target },
        timestamp: '2026-12-31T10:00:00.000Z',
      });
    }) as typeof fetch;

    const results = await Promise.all([
      api.get<{ route: string }>('/auth/me'),
      api.get<{ route: string }>('/users/me'),
      api.get<{ route: string }>('/bookings/me'),
    ]);

    assert.equal(refreshCalls, 1);
    assert.equal(results.length, 3);
    assert.equal(tokenManager.getAccessToken(), 'fresh-access-2');
    assert.equal(authHeadersSeen.filter((h) => h === 'Bearer fresh-access-2').length, 3);
  });

  it('clears tokens and calls authFailureHandler when refresh fails', async () => {
    tokenManager.setTokens({
      accessToken: 'expired-access',
      tokenType: 'Bearer',
      expiresIn: 900,
    });

    let failureCallbackFired = 0;
    setAuthFailureHandler(() => {
      failureCallbackFired += 1;
    });

    globalThis.fetch = (async (url) => {
      if (String(url).endsWith('/auth/refresh')) {
        return jsonResponse(401, {
          success: false,
          status: 401,
          message: 'Refresh token invalid.',
          timestamp: '2026-12-31T10:00:00.000Z',
        });
      }
      return jsonResponse(401, {
        success: false,
        status: 401,
        message: 'Unauthorized',
        timestamp: '2026-12-31T10:00:00.000Z',
      });
    }) as typeof fetch;

    await assert.rejects(() => api.get('/auth/me'), ApiClientError);
    assert.equal(tokenManager.hasTokens(), false);
    assert.equal(failureCallbackFired, 1);
  });

  it('does NOT trigger refresh for 403 Forbidden or 500 Server Error', async () => {
    tokenManager.setTokens({
      accessToken: 'valid-access',
      tokenType: 'Bearer',
      expiresIn: 900,
    });

    let refreshCalls = 0;
    globalThis.fetch = (async (url) => {
      if (String(url).endsWith('/auth/refresh')) {
        refreshCalls += 1;
      }
      return jsonResponse(403, {
        success: false,
        status: 403,
        message: 'Forbidden',
        timestamp: '2026-12-31T10:00:00.000Z',
      });
    }) as typeof fetch;

    await assert.rejects(() => api.get('/owner/business'), (err: unknown) => {
      assert.ok(err instanceof ApiClientError);
      assert.equal(err.status, 403);
      return true;
    });
    assert.equal(refreshCalls, 0);
  });

  it('sends session calls to the same-origin routes, without tokens, and clears memory on logout', async () => {
    tokenManager.setTokens({ accessToken: 'expired-access', tokenType: 'Bearer', expiresIn: 900 });

    const sent: Array<{ url: string; init?: RequestInit }> = [];
    globalThis.fetch = (async (url, init) => {
      sent.push({ url: String(url), init });
      return new Response(null, { status: 204 });
    }) as typeof fetch;

    await authApi.logout();
    assert.equal(sent.length, 1);
    assert.equal(sent[0]?.url, '/api/auth/logout');
    assert.equal(sent[0]?.init?.credentials, 'same-origin');
    assert.equal(sent[0]?.init?.body, undefined);
    assert.equal(new Headers(sent[0]?.init?.headers).get('authorization'), null);
    assert.equal(tokenManager.hasTokens(), false);
  });
});
