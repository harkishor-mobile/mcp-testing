/**
 * Coordinates the browser tabs that share one session cookie (ADR-18 Option W1).
 * Nothing stored or sent here is a token.
 */
export type SessionChange = 'signed-in' | 'signed-out';

const LOCK_NAME = 'nearkart-session';
const CHANNEL_NAME = 'nearkart-session';
const PENDING_SIGN_OUT_KEY = 'nearkart-sign-out-pending';

let channel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (!channel && typeof window !== 'undefined' && 'BroadcastChannel' in window) {
    channel = new BroadcastChannel(CHANNEL_NAME);
  }
  return channel;
}

/**
 * Runs one session request at a time across all tabs. Each refresh replaces the single-use token in
 * the shared cookie, so the next one may only start once that cookie has arrived.
 */
export function withSessionLock<T>(task: () => Promise<T>): Promise<T> {
  if (typeof window === 'undefined' || !navigator.locks) {
    return task();
  }
  return navigator.locks.request(LOCK_NAME, task) as Promise<T>;
}

/** Tells the other tabs, never this one. */
export function announceSessionChange(change: SessionChange): void {
  getChannel()?.postMessage(change);
}

export function onSessionChange(listener: (change: SessionChange) => void): () => void {
  const source = getChannel();
  const handle = (event: MessageEvent<SessionChange>) => listener(event.data);
  source?.addEventListener('message', handle);
  return () => source?.removeEventListener('message', handle);
}

/**
 * Remembers a sign-out that could not reach the server. Scripts cannot delete the HttpOnly cookie,
 * so without this the next page load would sign the user back in.
 */
export const pendingSignOut = {
  get(): boolean {
    try {
      return window.localStorage.getItem(PENDING_SIGN_OUT_KEY) !== null;
    } catch {
      return false;
    }
  },
  set(pending: boolean): void {
    try {
      if (pending) {
        window.localStorage.setItem(PENDING_SIGN_OUT_KEY, '1');
      } else {
        window.localStorage.removeItem(PENDING_SIGN_OUT_KEY);
      }
    } catch {
      // Storage is blocked; the sign-out in this tab still holds.
    }
  },
};
