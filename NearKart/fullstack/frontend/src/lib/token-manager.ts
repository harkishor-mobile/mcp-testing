import type { AuthTokenPair } from '@/types/api';

type TokenListener = (tokens: AuthTokenPair | null) => void;

/**
 * Centralized ADR-18 Option W2 in-memory token manager.
 *
 * SECURITY CONTRACT:
 * - Access and refresh tokens live ONLY in JavaScript memory.
 * - Never persisted to localStorage, sessionStorage, IndexedDB, or cookies.
 * - Hard page reload clears memory and requires signing in again.
 * - Never logs or exposes raw tokens to UI/debug output.
 *
 * Designed as an isolated module so future React Native clients can swap
 * in Keychain / Keystore storage behind the same contract.
 */
let currentTokens: AuthTokenPair | null = null;
/** Changes when a session ends, so late responses can tell that they belong to an older one. */
let sessionId = 0;
const listeners = new Set<TokenListener>();

function notify(): void {
  const snapshot = currentTokens ? { ...currentTokens } : null;
  listeners.forEach((listener) => {
    listener(snapshot);
  });
}

export const tokenManager = {
  getAccessToken(): string | null {
    return currentTokens?.accessToken ?? null;
  },

  getRefreshToken(): string | null {
    return currentTokens?.refreshToken ?? null;
  },

  getSessionId(): number {
    return sessionId;
  },

  hasTokens(): boolean {
    return currentTokens !== null;
  },

  setTokens(tokens: AuthTokenPair): void {
    currentTokens = {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      tokenType: tokens.tokenType,
      expiresIn: tokens.expiresIn,
    };
    notify();
  },

  clearTokens(): void {
    if (currentTokens === null) {
      return;
    }
    currentTokens = null;
    sessionId += 1;
    notify();
  },

  subscribe(listener: TokenListener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
