'use client';

import { useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { siteConfig } from '@/config/site';
import { strings } from '@/config/strings';
import { refreshSession, setAuthFailureHandler } from '@/lib/api-client';
import { authApi } from '@/lib/api/auth';
import { notificationsApi } from '@/lib/api/notifications';
import {
  clearActiveWebFcmToken,
  getActiveWebFcmToken,
  syncWebFcmTokenForUser,
} from '@/lib/firebase-messaging';
import { routes } from '@/lib/routes';
import { onSessionChange, pendingSignOut } from '@/lib/session-sync';
import { tokenManager } from '@/lib/token-manager';
import type { AuthUser, LoginPayload, RegisterPayload } from '@/types/auth';

export type AuthStatus = 'guest' | 'authenticated' | 'loading';

export interface AuthContextValue {
  user: AuthUser | null;
  status: AuthStatus;
  isAuthenticated: boolean;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  shouldRedirectGuest: (pathname: string) => boolean;
  refreshUser: () => Promise<AuthUser | null>;
  resendVerification: () => Promise<void>;
}

export const AuthContext = React.createContext<AuthContextValue | null>(null);

const SESSION_RESTORE_RETRY_MS = 5_000;

/** Registers this browser for push only when permission was already granted; never prompts. */
function syncPushToken(userId: string): void {
  void syncWebFcmTokenForUser({
    userId,
    requestPermission: false,
    registerFn: async (token, deviceName) => {
      await notificationsApi.registerDeviceToken({ token, platform: 'WEB', deviceName });
    },
  });
}

/**
 * Centralized AuthProvider for ADR-18 Option W1:
 * - Starts as `loading` on every page load and restores the session from the encrypted cookie.
 * - The access token lives only in the in-memory tokenManager.
 * - Keeps waiting while the server is unreachable instead of treating the user as signed out.
 * - Follows sign-ins and sign-outs in other tabs, because all tabs share the cookie.
 * - Clears user state and redirects to login when the backend rejects the session.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const signOutOriginRef = React.useRef<string | null>(null);
  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [status, setStatus] = React.useState<AuthStatus>('loading');

  React.useEffect(() => {
    if (signOutOriginRef.current !== null && pathname !== signOutOriginRef.current) {
      signOutOriginRef.current = null;
    }
  }, [pathname]);

  React.useEffect(() => {
    const unsubscribe = tokenManager.subscribe((tokens) => {
      if (!tokens) {
        // Cached bookings and business data belong to the session that just ended.
        queryClient.clear();
        setUser(null);
        setStatus('guest');
      }
    });

    setAuthFailureHandler(() => {
      setUser(null);
      setStatus('guest');
      toast.error(strings.errors.sessionExpired);
      if (typeof window !== 'undefined') {
        const next = `${window.location.pathname}${window.location.search}`;
        if (!window.location.pathname.startsWith('/login')) {
          router.replace(`${routes.auth.login}?next=${encodeURIComponent(next)}`);
        }
      }
    });

    return () => {
      unsubscribe();
      setAuthFailureHandler(null);
    };
  }, [router, queryClient]);

  React.useEffect(() => {
    let active = true;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const restoreSession = async (): Promise<void> => {
      clearTimeout(retryTimer);
      if (pendingSignOut.get()) {
        await authApi.logout().catch(() => undefined);
      }
      const sessionId = tokenManager.getSessionId();
      // A sign-in, a sign-out or an unmount meanwhile makes this restore obsolete.
      const isCurrent = () => active && tokenManager.getSessionId() === sessionId;

      try {
        if (!tokenManager.hasTokens()) {
          const outcome = pendingSignOut.get()
            ? ({ kind: 'ended' } as const)
            : await refreshSession();
          if (outcome.kind === 'ended') {
            if (active && !tokenManager.hasTokens()) {
              setStatus('guest');
            }
            return;
          }
          if (outcome.kind === 'unavailable') {
            throw outcome.error;
          }
        }
        const profile = await authApi.getMe();
        if (isCurrent()) {
          setUser(profile);
          setStatus('authenticated');
          syncPushToken(profile.id);
        }
      } catch {
        // A rejected session has already cleared the token; anything else is temporary.
        if (isCurrent()) {
          retryTimer = setTimeout(() => void restoreSession(), SESSION_RESTORE_RETRY_MS);
        }
      }
    };

    void restoreSession();
    const unsubscribe = onSessionChange((change) => {
      clearTimeout(retryTimer);
      tokenManager.clearTokens();
      if (change === 'signed-out') {
        setStatus('guest');
      } else {
        setStatus('loading');
        void restoreSession();
      }
    });
    return () => {
      active = false;
      clearTimeout(retryTimer);
      unsubscribe();
    };
  }, []);

  const login = React.useCallback(async (payload: LoginPayload): Promise<AuthUser> => {
    signOutOriginRef.current = null;
    setStatus('loading');
    try {
      const session = await authApi.login(payload);
      setUser(session.user);
      setStatus('authenticated');
      syncPushToken(session.user.id);
      return session.user;
    } catch (error) {
      setUser(null);
      setStatus('guest');
      throw error;
    }
  }, []);

  const register = React.useCallback(async (payload: RegisterPayload): Promise<AuthUser> => {
    signOutOriginRef.current = null;
    setStatus('loading');
    try {
      const session = await authApi.register(payload);
      setUser(session.user);
      setStatus('authenticated');
      syncPushToken(session.user.id);
      return session.user;
    } catch (error) {
      setUser(null);
      setStatus('guest');
      throw error;
    }
  }, []);

  const deactivateCurrentPushTokenBestEffort = React.useCallback(async (): Promise<void> => {
    const token = getActiveWebFcmToken();
    if (!token) {
      return;
    }
    try {
      await notificationsApi.removeDeviceToken(token);
    } catch {
      // Logout must never be blocked by push-token cleanup failures or expired sessions.
    } finally {
      clearActiveWebFcmToken();
    }
  }, []);

  const logout = React.useCallback(async (): Promise<void> => {
    signOutOriginRef.current =
      typeof window !== 'undefined' ? window.location.pathname : null;
    try {
      await deactivateCurrentPushTokenBestEffort();
      await authApi.logout();
      toast.success(strings.auth.signedOut);
    } catch {
      toast.success(strings.auth.signedOutLocally);
    } finally {
      clearActiveWebFcmToken();
      setUser(null);
      setStatus('guest');
      router.replace(routes.home);
    }
  }, [router, deactivateCurrentPushTokenBestEffort]);

  const logoutAll = React.useCallback(async (): Promise<void> => {
    signOutOriginRef.current =
      typeof window !== 'undefined' ? window.location.pathname : null;
    try {
      await deactivateCurrentPushTokenBestEffort();
      await authApi.logoutAll();
      toast.success(strings.auth.signedOutAll);
    } finally {
      clearActiveWebFcmToken();
      setUser(null);
      setStatus('guest');
      router.replace(routes.auth.login);
    }
  }, [router, deactivateCurrentPushTokenBestEffort]);

  const shouldRedirectGuest = React.useCallback(
    (currentPath: string): boolean => signOutOriginRef.current !== currentPath,
    [],
  );

  const refreshUser = React.useCallback(async (): Promise<AuthUser | null> => {
    if (!tokenManager.hasTokens()) {
      setUser(null);
      setStatus('guest');
      return null;
    }
    try {
      const profile = await authApi.getMe();
      setUser(profile);
      setStatus('authenticated');
      return profile;
    } catch {
      return null;
    }
  }, []);

  const resendVerification = React.useCallback(async (): Promise<void> => {
    const result = await authApi.resendVerification();
    if (siteConfig.emailDeliveryEnabled && result.sent) {
      toast.success(strings.auth.codeSent);
    }
  }, []);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      isAuthenticated: status === 'authenticated' && user !== null,
      login,
      register,
      logout,
      logoutAll,
      shouldRedirectGuest,
      refreshUser,
      resendVerification,
    }),
    [
      user,
      status,
      login,
      register,
      logout,
      logoutAll,
      shouldRedirectGuest,
      refreshUser,
      resendVerification,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error(strings.errors.authProviderMissing);
  }
  return ctx;
}
