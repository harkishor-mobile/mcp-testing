import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { tokenManager } from '@/lib/token-manager';

describe('tokenManager (ADR-18 Option W1 in-memory access token)', () => {
  beforeEach(() => {
    tokenManager.clearTokens();
  });

  it('starts empty and stores/retrieves tokens strictly in memory', () => {
    assert.equal(tokenManager.hasTokens(), false);
    assert.equal(tokenManager.getAccessToken(), null);

    tokenManager.setTokens({
      accessToken: 'access-1',
      tokenType: 'Bearer',
      expiresIn: 900,
    });

    assert.equal(tokenManager.hasTokens(), true);
    assert.equal(tokenManager.getAccessToken(), 'access-1');
  });

  it('notifies subscribers on token set, rotation, and clear', () => {
    const seen: Array<string | null> = [];
    const unsubscribe = tokenManager.subscribe((tokens) => {
      seen.push(tokens?.accessToken ?? null);
    });

    tokenManager.setTokens({
      accessToken: 'a1',
      tokenType: 'Bearer',
      expiresIn: 900,
    });
    tokenManager.setTokens({
      accessToken: 'a2',
      tokenType: 'Bearer',
      expiresIn: 900,
    });
    tokenManager.clearTokens();
    unsubscribe();

    tokenManager.setTokens({
      accessToken: 'a3',
      tokenType: 'Bearer',
      expiresIn: 900,
    });

    assert.deepEqual(seen, ['a1', 'a2', null]);
  });

  it('never keeps a refresh token, and starts a new session id on every clear', () => {
    const grant = { accessToken: 'a1', refreshToken: 'r1', tokenType: 'Bearer', expiresIn: 900 } as const;
    let seen: object | null = null;
    const unsubscribe = tokenManager.subscribe((tokens) => {
      seen = tokens;
    });
    tokenManager.setTokens(grant);
    unsubscribe();
    assert.doesNotMatch(JSON.stringify(seen), /r1|refreshToken/);

    tokenManager.clearTokens();
    const id = tokenManager.getSessionId();
    tokenManager.clearTokens();
    assert.notEqual(tokenManager.getSessionId(), id);
  });
});
