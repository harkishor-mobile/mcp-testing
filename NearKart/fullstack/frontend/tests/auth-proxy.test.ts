import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { NextRequest } from 'next/server';
import { handleAuthAction } from '@/lib/server/auth-proxy';
import { openRefreshToken, sealRefreshToken, SESSION_COOKIE } from '@/lib/server/session-cookie';

const originalFetch = globalThis.fetch;
const ORIGIN = 'http://localhost:3000';

interface ApiCall {
  url: string;
  headers: Headers;
  body: Record<string, unknown>;
}
let calls: ApiCall[] = [];

function installApi(reply: () => Response | Promise<Response>): void {
  globalThis.fetch = (async (url, init) => {
    calls.push({
      url: String(url),
      headers: new Headers(init?.headers),
      body: JSON.parse(String(init?.body)) as Record<string, unknown>,
    });
    return reply();
  }) as typeof fetch;
}

const success = (data: unknown, status = 200) =>
  Response.json({ success: true, message: 'OK', status, data, timestamp: '' }, { status });
const failure = (status: number, headers?: HeadersInit) =>
  Response.json({ success: false, status, message: 'No', timestamp: '' }, { status, headers });
const pair = (n: number) => ({
  accessToken: `access-${n}`,
  refreshToken: `refresh-${n}`,
  tokenType: 'Bearer',
  expiresIn: 900,
});

function send(
  action: string,
  options: { token?: string; cookie?: string; body?: unknown; headers?: Record<string, string> } = {},
) {
  const cookie = options.cookie ?? (options.token ? sealRefreshToken(options.token) : undefined);
  return handleAuthAction(
    new NextRequest(`${ORIGIN}/api/auth/${action}`, {
      method: 'POST',
      headers: {
        origin: ORIGIN,
        host: 'localhost:3000',
        ...(cookie ? { cookie: `${SESSION_COOKIE}=${cookie}` } : {}),
        ...options.headers,
      },
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    }),
    action,
  );
}

type Reply = Awaited<ReturnType<typeof send>>;
const storedToken = (reply: Reply) => openRefreshToken(reply.cookies.get(SESSION_COOKIE)?.value);
const isCleared = (reply: Reply) => reply.cookies.get(SESSION_COOKIE)?.maxAge === 0;

describe('session cookie routes (ADR-18 Option W1)', () => {
  beforeEach(() => {
    calls = [];
    process.env.SESSION_COOKIE_SECRET = 'test-only-secret-with-at-least-32-characters';
  });
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('keeps the refresh token out of the reply and seals it in an HttpOnly cookie', async () => {
    installApi(() => success({ user: { id: 'u1' }, ...pair(1) }));
    const reply = await send('login', { body: { email: 'a@b.co', password: 'x' } });

    const text = await reply.text();
    assert.match(text, /access-1/);
    assert.doesNotMatch(text, /refresh/i);
    const header = reply.headers.get('set-cookie') ?? '';
    assert.match(header, /HttpOnly/i);
    assert.match(header, /SameSite=lax/i);
    assert.match(header, /Path=\/api\/auth/);
    assert.doesNotMatch(header, /refresh-1/);
    assert.equal(storedToken(reply), 'refresh-1');
    assert.equal(reply.headers.get('cache-control'), 'no-store');
  });

  it('marks the cookie Secure in production', async () => {
    const env = process.env as Record<string, string | undefined>;
    const before = env.NODE_ENV;
    env.NODE_ENV = 'production';
    try {
      installApi(() => success(pair(2)));
      assert.match((await send('refresh', { token: 'refresh-1' })).headers.get('set-cookie') ?? '', /Secure/);
    } finally {
      if (before === undefined) delete env.NODE_ENV;
      else env.NODE_ENV = before;
    }
  });

  it('rotates the stored token and passes on the client details but never the cookie', async () => {
    installApi(() => success(pair(2)));
    const reply = await send('refresh', {
      token: 'refresh-1',
      headers: { 'user-agent': 'UA', 'x-forwarded-for': '203.0.113.9' },
    });
    assert.deepEqual(calls[0]?.body, { refreshToken: 'refresh-1' });
    assert.equal(calls[0]?.headers.get('user-agent'), 'UA');
    assert.equal(calls[0]?.headers.get('x-forwarded-for'), '203.0.113.9');
    assert.equal(calls[0]?.headers.get('cookie'), null);
    assert.equal(storedToken(reply), 'refresh-2');
    assert.doesNotMatch(await reply.text(), /refresh-2/);
  });

  it('shares one rotation between overlapping requests, and never replays a finished one', async () => {
    let finish: (response: Response) => void = () => undefined;
    installApi(() => new Promise<Response>((resolve) => { finish = resolve; }));
    const cookie = sealRefreshToken('refresh-1');
    const both = Promise.all([send('refresh', { cookie }), send('refresh', { cookie })]);
    await new Promise((resolve) => setImmediate(resolve));
    finish(success(pair(2)));
    const replies = await both;
    assert.equal(calls.length, 1);
    assert.deepEqual(replies.map(storedToken), ['refresh-2', 'refresh-2']);

    installApi(() => failure(401));
    assert.equal((await send('refresh', { cookie })).status, 401);
    assert.equal(calls.length, 2);
  });

  it('continues a session after a page load without using up the refresh token', async () => {
    installApi(() => success(pair(21)));
    const cookie = (await send('login', { body: {} })).cookies.get(SESSION_COOKIE)?.value;
    installApi(() => success(pair(22)));

    for (let reload = 0; reload < 3; reload += 1) {
      const reply = await send('session', { cookie });
      assert.match(await reply.text(), /access-21/);
      assert.equal(reply.headers.get('set-cookie'), null);
    }
    assert.equal(calls.length, 1);

    // A rejected access token always leads to a real refresh, after which the old token is unknown.
    const refreshed = await send('refresh', { cookie });
    assert.equal(storedToken(refreshed), 'refresh-22');
    installApi(() => failure(401));
    assert.equal(isCleared(await send('session', { cookie })), true);
    assert.equal(calls.length, 3);
  });

  it('refreshes on a page load when the access token is about to expire or unknown', async () => {
    installApi(() => success({ ...pair(31), expiresIn: 4 }));
    const cookie = (await send('login', { body: {} })).cookies.get(SESSION_COOKIE)?.value;
    installApi(() => success(pair(32)));
    assert.equal(storedToken(await send('session', { cookie })), 'refresh-32');
    assert.equal(storedToken(await send('session', { token: 'from-another-server' })), 'refresh-32');
    assert.match(calls[1]?.url ?? '', /\/api\/v1\/auth\/refresh$/);
  });

  it('forgets the access token on logout', async () => {
    installApi(() => success(pair(41)));
    const cookie = (await send('login', { body: {} })).cookies.get(SESSION_COOKIE)?.value;
    installApi(() => success({}));
    await send('logout', { cookie });
    installApi(() => failure(401));
    assert.equal((await send('session', { cookie })).status, 401);
  });

  it('answers 204 without calling the API when there is no usable cookie', async () => {
    installApi(() => success(pair(9)));
    const valid = sealRefreshToken('refresh-1');
    const tampered = `${valid.slice(0, -4)}${valid.endsWith('AAAA') ? 'BBBB' : 'AAAA'}`;
    for (const cookie of [undefined, 'garbage', tampered]) {
      for (const action of ['session', 'refresh', 'logout']) {
        const reply = await send(action, { cookie });
        assert.equal(reply.status, 204);
        assert.equal(isCleared(reply), true);
      }
    }
    process.env.SESSION_COOKIE_SECRET = 'another-secret-with-at-least-32-characters!';
    assert.equal((await send('refresh', { cookie: valid })).status, 204);
    assert.equal(calls.length, 0);
  });

  it('ends the cookie only when the API rejects the token, not on temporary failures', async () => {
    installApi(() => failure(401));
    assert.equal(isCleared(await send('refresh', { token: 'refresh-1' })), true);

    for (const status of [429, 500, 503]) {
      installApi(() => failure(status, { 'retry-after': '7' }));
      const reply = await send('refresh', { token: 'refresh-1' });
      assert.equal(reply.status, status);
      assert.equal(reply.headers.get('retry-after'), '7');
      assert.equal(reply.headers.get('set-cookie'), null);
    }
    installApi(() => { throw new TypeError('fetch failed'); });
    const offline = await send('refresh', { token: 'refresh-1' });
    assert.equal(offline.status, 503);
    assert.equal(offline.headers.get('set-cookie'), null);
  });

  it('revokes the session on logout and deletes the cookie even if the API is down', async () => {
    installApi(() => success({}));
    assert.equal(isCleared(await send('logout', { token: 'refresh-1' })), true);
    assert.deepEqual(calls[0]?.body, { refreshToken: 'refresh-1' });

    installApi(() => { throw new TypeError('fetch failed'); });
    assert.equal(isCleared(await send('logout', { token: 'refresh-1' })), true);
  });

  it('uses the stored token for a password change and keeps this browser signed in', async () => {
    installApi(() => success(pair(2)));
    const reply = await send('change-password', {
      token: 'refresh-1',
      body: { currentPassword: 'a', newPassword: 'b' },
      headers: { authorization: 'Bearer access-1' },
    });
    assert.deepEqual(calls[0]?.body, { currentPassword: 'a', newPassword: 'b', refreshToken: 'refresh-1' });
    assert.equal(calls[0]?.headers.get('authorization'), 'Bearer access-1');
    assert.equal(storedToken(reply), 'refresh-2');

    installApi(() => failure(400));
    const wrong = await send('change-password', { token: 'refresh-1', body: {} });
    assert.equal(wrong.headers.get('set-cookie'), null);
  });

  it('deletes the cookie after a password reset and after signing out everywhere', async () => {
    installApi(() => success({ sessionsRevoked: true }));
    assert.equal(isCleared(await send('reset-password', { token: 'refresh-1', body: {} })), true);
    assert.equal(isCleared(await send('logout-all', { token: 'refresh-1' })), true);
  });

  it('refuses requests from other sites and unknown actions', async () => {
    installApi(() => success(pair(2)));
    for (const headers of [
      { origin: 'https://evil.example' },
      { origin: 'null' },
      { origin: 'http://localhost:3000.evil.example' },
    ]) {
      const reply = await send('refresh', { token: 'refresh-1', headers });
      assert.equal(reply.status, 403);
      assert.equal(reply.headers.get('set-cookie'), null);
    }
    const noOrigin = await handleAuthAction(
      new NextRequest(`${ORIGIN}/api/auth/refresh`, { method: 'POST' }),
      'refresh',
    );
    assert.equal(noOrigin.status, 403);
    assert.equal((await send('me', { token: 'refresh-1' })).status, 404);
    assert.equal((await send('constructor')).status, 404);
    assert.equal(calls.length, 0);
  });

  it('refuses to create a session when the cookie secret is missing or too short', async (t) => {
    const log = t.mock.method(console, 'error', () => undefined);
    process.env.SESSION_COOKIE_SECRET = 'short';
    installApi(() => success(pair(1)));
    assert.equal((await send('login', { body: {} })).status, 500);
    assert.equal(calls.length, 0);
    assert.match(String(log.mock.calls[0]?.arguments[0]), /SESSION_COOKIE_SECRET/);
  });
});
