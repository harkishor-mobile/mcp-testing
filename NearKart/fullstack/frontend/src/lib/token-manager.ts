import type { AccessGrant } from '@/types/api';

type TokenListener = (tokens: AccessGrant | null) => void;

/**
 * In-memory access token (ADR-18 Option W1).
 *
 * SECURITY CONTRACT:
 * - The access token lives ONLY in JavaScript memory, never in browser storage or a readable cookie.
 * - The refresh token never reaches JavaScript. It stays in an encrypted HttpOnly cookie that only
 *   the Next.js server can open, and a page load uses it to get a new access token.
 * - Never logs or exposes raw tokens to UI/debug output.
 */
let currentTokens: AccessGrant | null = null;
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

  getSessionId(): number {
    return sessionId;
  },

  hasTokens(): boolean {
    return currentTokens !== null;
  },

  setTokens(tokens: AccessGrant): void {
    currentTokens = {
      accessToken: tokens.accessToken,
      tokenType: tokens.tokenType,
      expiresIn: tokens.expiresIn,
    };
    notify();
  },

  clearTokens(): void {
    // Also counts without tokens, so a session restore that is still running is discarded.
    sessionId += 1;
    if (currentTokens === null) {
      return;
    }
    currentTokens = null;
    notify();
  },

  subscribe(listener: TokenListener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
