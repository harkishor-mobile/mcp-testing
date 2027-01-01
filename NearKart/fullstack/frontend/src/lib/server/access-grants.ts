import { createHash } from 'node:crypto';
import type { AccessGrant } from '@/types/api';

/**
 * Remembers the access token issued together with the current refresh token, in this server's memory.
 *
 * A page load can then continue the session without replacing the single-use refresh token each time.
 * Otherwise a page that is refreshed twice in a row could lose the new cookie on its way to the
 * browser, and the backend would treat the next request as token reuse and sign the user out.
 *
 * Entries are only found by the unused token that is in the cookie now, so this is not a grace period
 * for old tokens. Another server instance, or a restart, simply falls back to a normal refresh.
 */
interface RememberedGrant {
  accessToken: string;
  tokenType: AccessGrant['tokenType'];
  expiresAt: number;
}

const MAX_ENTRIES = 10_000;
const MIN_REMAINING_MS = 5_000;
const grants = new Map<string, RememberedGrant>();

const keyOf = (refreshToken: string) => createHash('sha256').update(refreshToken).digest('base64url');

export function rememberGrant(refreshToken: string, grant: AccessGrant): void {
  const now = Date.now();
  // The oldest entries come first, and they all live equally long.
  for (const [key, { expiresAt }] of grants) {
    if (expiresAt > now && grants.size < MAX_ENTRIES) {
      break;
    }
    grants.delete(key);
  }
  grants.set(keyOf(refreshToken), {
    accessToken: grant.accessToken,
    tokenType: grant.tokenType,
    expiresAt: now + grant.expiresIn * 1000,
  });
}

export function recallGrant(refreshToken: string): AccessGrant | null {
  const grant = grants.get(keyOf(refreshToken));
  const remainingMs = grant ? grant.expiresAt - Date.now() : 0;
  return grant && remainingMs > MIN_REMAINING_MS
    ? {
        accessToken: grant.accessToken,
        tokenType: grant.tokenType,
        expiresIn: Math.floor(remainingMs / 1000),
      }
    : null;
}

export function forgetGrant(refreshToken: string): void {
  grants.delete(keyOf(refreshToken));
}
