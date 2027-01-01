import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { PathnameContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime';
import * as React from 'react';
import { renderToString } from 'react-dom/server';
import { ProtectedRoute } from '@/components/auth/route-guard';
import { AuthProvider, useAuth } from '@/contexts/auth-context';
import { api, ApiClientError, refreshSession, setAuthFailureHandler } from '@/lib/api-client';
import { authApi } from '@/lib/api/auth';
import { tokenManager } from '@/lib/token-manager';
import type { AccessGrant } from '@/types/api';

const originalFetch = globalThis.fetch;

const pair = (n: number): AccessGrant => ({
  accessToken: `access-${n}`,
  tokenType: 'Bearer',
  expiresIn: 900,
});

const success = (data: unknown) =>
  Response.json({ success: true, message: 'OK', status: 200, data, timestamp: '' });

const failure = (status: number) =>
  Response.json({ success: false, status, message: `Error ${status}`, timestamp: '' }, { status });

interface FakeBackend {
  refreshes: number;
  logouts: number;
  apiCalls: number;
}

/** Accepts one access token, and answers refreshes with the given replies in turn. */
function installBackend(
  validAccess: () => string,
  refreshReplies: Array<() => Response | Promise<Response>>,
): FakeBackend {
  const seen: FakeBackend = { refreshes: 0, logouts: 0, apiCalls: 0 };
  globalThis.fetch = (async (url, init) => {
    const target = String(url);
    if (/\/auth\/(session|refresh|logout)$/.test(target)) {
      assert.ok(target.startsWith('/api/auth/'), 'session calls stay on this origin');
      if (target.endsWith('/auth/logout')) {
        seen.logouts += 1;
        return new Response(null, { status: 204 });
      }
      seen.refreshes += 1;
      const reply = refreshReplies[seen.refreshes - 1];
      assert.ok(reply, 'unexpected extra refresh');
      return reply();
    }
    seen.apiCalls += 1;
    const headers = init?.headers as Record<string, string>;
    return headers.Authorization === `Bearer ${validAccess()}` ? success({ ok: true }) : failure(401);
  }) as typeof fetch;
  return seen;
}

const isApiError = (status: number) => (error: unknown) =>
  error instanceof ApiClientError && error.status === status;

describe('session renewal (NK-11)', () => {
  let signedOut = 0;

  beforeEach(() => {
    signedOut = 0;
    tokenManager.setTokens(pair(1));
    setAuthFailureHandler(() => {
      signedOut += 1;
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    setAuthFailureHandler(null);
    tokenManager.clearTokens();
  });

  it('renews an expired access token, and replays the request, each time it expires', async () => {
    let valid = 'access-2';
    const backend = installBackend(() => valid, [() => success(pair(2)), () => success(pair(3))]);

    assert.deepEqual(await api.get('/bookings/me'), { ok: true });
    valid = 'access-3';
    assert.deepEqual(await api.post('/bookings', { a: 1 }), { ok: true });

    assert.equal(backend.refreshes, 2);
    assert.equal(tokenManager.getAccessToken(), 'access-3');
    assert.equal(signedOut, 0);
  });

  it('reuses tokens that another request rotated while this one was in flight', async () => {
    const backend = installBackend(() => 'access-2', []);
    const inner = globalThis.fetch;
    globalThis.fetch = (async (url, init) => {
      const response = await inner(url, init);
      tokenManager.setTokens(pair(2));
      return response;
    }) as typeof fetch;

    assert.deepEqual(await api.get('/bookings/me'), { ok: true });
    assert.equal(backend.refreshes, 0);
  });

  it('stops after one retry when the renewed token is refused too', async () => {
    const backend = installBackend(() => 'never', [() => success(pair(2))]);
    await assert.rejects(() => api.get('/bookings/me'), isApiError(401));
    assert.equal(backend.refreshes, 1);
    assert.equal(backend.apiCalls, 2);
  });

  const temporaryFailures: Array<[string, number, () => Response]> = [
    ['a network failure', 0, () => { throw new TypeError('Failed to fetch'); }],
    ['HTTP 500', 500, () => failure(500)],
    ['HTTP 503', 503, () => failure(503)],
    ['HTTP 429', 429, () => failure(429)],
    ['a gateway HTML page', 502, () => new Response('<html></html>', { status: 502 })],
  ];
  for (const [name, status, reply] of temporaryFailures) {
    it(`keeps the session after ${name} during refresh and recovers on the next call`, async () => {
      const backend = installBackend(() => 'access-2', [reply, () => success(pair(2))]);

      await assert.rejects(() => api.get('/bookings/me'), (error: unknown) => {
        assert.ok(isApiError(status)(error));
        assert.equal((error as ApiClientError).isNetworkError, status === 0);
        return true;
      });
      assert.equal(tokenManager.hasTokens(), true);
      assert.equal(signedOut, 0);

      assert.deepEqual(await api.get('/bookings/me'), { ok: true });
      assert.equal(backend.refreshes, 2);
    });
  }

  it('signs out once when the backend rejects the token for several waiting requests', async () => {
    const backend = installBackend(() => 'access-2', [() => failure(401)]);
    const results = await Promise.allSettled([
      api.get('/auth/me'),
      api.get('/bookings/me'),
      api.get('/users/me'),
    ]);
    assert.ok(results.every((r) => r.status === 'rejected' && isApiError(401)(r.reason)));
    assert.equal(backend.refreshes, 1);
    assert.equal(tokenManager.hasTokens(), false);
    assert.equal(signedOut, 1);
  });

  it('does not restore the session when the user signs out during a refresh', async () => {
    let finishRefresh: (response: Response) => void = () => undefined;
    const backend = installBackend(
      () => 'access-2',
      [() => new Promise<Response>((resolve) => { finishRefresh = resolve; })],
    );

    const pending = assert.rejects(() => api.get('/bookings/me'), isApiError(401));
    while (backend.refreshes === 0) {
      await new Promise((resolve) => setImmediate(resolve));
    }
    await authApi.logout();
    finishRefresh(success(pair(2)));
    await pending;

    assert.equal(tokenManager.hasTokens(), false);
    assert.equal(backend.logouts, 1);
    assert.equal(signedOut, 0);
  });

  it('never replays a request from an ended session with the next session tokens', async () => {
    const backend = installBackend(() => 'access-2', []);
    const inner = globalThis.fetch;
    globalThis.fetch = (async (url, init) => {
      const response = await inner(url, init);
      tokenManager.clearTokens();
      tokenManager.setTokens(pair(2));
      return response;
    }) as typeof fetch;

    await assert.rejects(() => api.post('/bookings/1/cancel'), isApiError(401));
    assert.equal(backend.apiCalls, 1);
    assert.equal(tokenManager.getAccessToken(), 'access-2');
  });

  it('signs out cleanly when a rotation succeeded but its response was lost', async () => {
    // The backend treats the retry as token reuse and revokes the family (ADR-06 / ADR-18).
    const backend = installBackend(
      () => 'access-2',
      [() => { throw new TypeError('Failed to fetch'); }, () => failure(401)],
    );
    await assert.rejects(() => api.get('/bookings/me'), isApiError(0));
    assert.equal(tokenManager.hasTokens(), true);
    await assert.rejects(() => api.get('/bookings/me'), isApiError(401));
    assert.equal(tokenManager.hasTokens(), false);
    assert.equal(signedOut, 1);
    assert.equal(backend.refreshes, 2);
  });

  it('restores the session after a page load, when memory holds no token', async () => {
    tokenManager.clearTokens();
    const backend = installBackend(() => 'access-2', [() => success(pair(2))]);
    const [first, second] = await Promise.all([refreshSession(), refreshSession()]);
    assert.deepEqual([first.kind, second.kind], ['refreshed', 'refreshed']);
    assert.equal(backend.refreshes, 1);
    assert.equal(tokenManager.getAccessToken(), 'access-2');
  });

  const noSession: Array<[string, () => Response]> = [
    ['there is no cookie', () => new Response(null, { status: 204 })],
    ['the saved session was rejected', () => failure(401)],
  ];
  for (const [name, reply] of noSession) {
    it(`treats a visitor as a guest without an error message when ${name}`, async () => {
      tokenManager.clearTokens();
      installBackend(() => 'never', [reply]);
      assert.equal((await refreshSession()).kind, 'ended');
      assert.equal(tokenManager.hasTokens(), false);
      assert.equal(signedOut, 0);
    });
  }

  it('reports a temporary failure during restore instead of ending the session', async () => {
    tokenManager.clearTokens();
    installBackend(() => 'never', [() => failure(503)]);
    assert.equal((await refreshSession()).kind, 'unavailable');
  });

  it('does not reuse a refresh from an earlier session', async () => {
    const replies: Array<(response: Response) => void> = [];
    const wait = () => new Promise<Response>((resolve) => replies.push(resolve));
    const backend = installBackend(() => 'access-3', [wait, wait]);

    const oldRefresh = refreshSession();
    tokenManager.clearTokens();
    const newRefresh = refreshSession();
    assert.equal(backend.refreshes, 2);
    replies[1]?.(success(pair(3)));
    replies[0]?.(success(pair(2)));

    assert.equal((await oldRefresh).kind, 'ended');
    assert.equal((await newRefresh).kind, 'refreshed');
    assert.equal(tokenManager.getAccessToken(), 'access-3');
  });

  it('clears local tokens on logout even when the backend cannot be reached', async () => {
    globalThis.fetch = (async () => {
      throw new TypeError('Failed to fetch');
    }) as typeof fetch;
    await assert.rejects(() => authApi.logout(), isApiError(0));
    assert.equal(tokenManager.hasTokens(), false);
  });
});

describe('AuthProvider initialization (NK-11)', () => {
  const noop = () => undefined;
  const router = {
    push: noop, replace: noop, refresh: noop, back: noop, forward: noop, prefetch: noop,
  } as unknown as React.ContextType<typeof AppRouterContext>;

  function Status() {
    return React.createElement('i', null, useAuth().status);
  }

  const render = (child: React.ReactNode) =>
    renderToString(
      React.createElement(
        AppRouterContext.Provider,
        { value: router },
        React.createElement(
          PathnameContext.Provider,
          { value: '/dashboard' },
          React.createElement(
            QueryClientProvider,
            { client: new QueryClient() },
            React.createElement(AuthProvider, null, child),
          ),
        ),
      ),
    );

  afterEach(() => tokenManager.clearTokens());

  it('starts as loading, not guest, after a page load while the session is being restored', () => {
    assert.match(render(React.createElement(Status)), /<i>loading<\/i>/);
  });

  it('starts as loading, not guest, when it remounts while tokens are in memory', () => {
    tokenManager.setTokens(pair(1));
    assert.match(render(React.createElement(Status)), /<i>loading<\/i>/);
  });

  it('hides protected content until the session is confirmed', () => {
    const html = render(React.createElement(ProtectedRoute, null, 'private content'));
    assert.doesNotMatch(html, /private content/);
    assert.match(html, /role="status"/);
  });
});
