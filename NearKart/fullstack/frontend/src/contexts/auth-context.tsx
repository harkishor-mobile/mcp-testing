'use client';

import { useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { siteConfig } from '@/config/site';
import { strings } from '@/config/strings';
import { setAuthFailureHandler } from '@/lib/api-client';
import { authApi } from '@/lib/api/auth';
import { notificationsApi } from '@/lib/api/notifications';
import {
  clearActiveWebFcmToken,
  getActiveWebFcmToken,
  syncWebFcmTokenForUser,
} from '@/lib/firebase-messaging';
import { routes } from '@/lib/routes';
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

/**
 * Centralized AuthProvider adhering strictly to ADR-18 Option W2:
 * - Always starts unauthenticated on page load/reload (zero storage restoration).
 * - Tokens live exclusively inside the in-memory tokenManager.
 * - Reloads the user when it remounts while tokens are still in memory (e.g. a dev hot update).
 * - Clears user state and redirects to login when the backend rejects the session.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const signOutOriginRef = React.useRef<string | null>(null);
  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [status, setStatus] = React.useState<AuthStatus>(() =>
    tokenManager.hasTokens() ? 'loading' : 'guest',
  );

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

    const restoreUser = async (): Promise<void> => {
      if (!tokenManager.hasTokens()) {
        return;
      }
      try {
        const profile = await authApi.getMe();
        if (active) {
          setUser(profile);
          setStatus('authenticated');
        }
      } catch {
        // A rejected session has already cleared the tokens; anything else is temporary.
        if (active) {
          retryTimer = setTimeout(() => void restoreUser(), SESSION_RESTORE_RETRY_MS);
        }
      }
    };

    void restoreUser();
    return () => {
      active = false;
      clearTimeout(retryTimer);
    };
  }, []);

  const login = React.useCallback(async (payload: LoginPayload): Promise<AuthUser> => {
    signOutOriginRef.current = null;
    setStatus('loading');
    try {
      const session = await authApi.login(payload);
      setUser(session.user);
      setStatus('authenticated');
      // Only sync silently when permission is already granted; never prompt uninvited.
      void syncWebFcmTokenForUser({
        userId: session.user.id,
        requestPermission: false,
        registerFn: async (token, deviceName) => {
          await notificationsApi.registerDeviceToken({
            token,
            platform: 'WEB',
            deviceName,
          });
        },
      });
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
      void syncWebFcmTokenForUser({
        userId: session.user.id,
        requestPermission: false,
        registerFn: async (token, deviceName) => {
          await notificationsApi.registerDeviceToken({
            token,
            platform: 'WEB',
            deviceName,
          });
        },
      });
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
