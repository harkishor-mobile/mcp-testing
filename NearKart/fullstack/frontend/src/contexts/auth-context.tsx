'use client';

import { useRouter } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { siteConfig } from '@/config/site';
import { strings } from '@/config/strings';
import { setAuthFailureHandler } from '@/lib/api-client';
import { authApi } from '@/lib/api/auth';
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
  refreshUser: () => Promise<AuthUser | null>;
  resendVerification: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

/**
 * Centralized AuthProvider adhering strictly to ADR-18 Option W2:
 * - Always starts unauthenticated on page load/reload (zero storage restoration).
 * - Tokens live exclusively inside the in-memory tokenManager.
 * - Clears user state and redirects to login when token refresh fails.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [status, setStatus] = React.useState<AuthStatus>('guest');

  React.useEffect(() => {
    const unsubscribe = tokenManager.subscribe((tokens) => {
      if (!tokens) {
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
  }, [router]);

  const login = React.useCallback(async (payload: LoginPayload): Promise<AuthUser> => {
    setStatus('loading');
    try {
      const session = await authApi.login(payload);
      setUser(session.user);
      setStatus('authenticated');
      return session.user;
    } catch (error) {
      setUser(null);
      setStatus('guest');
      throw error;
    }
  }, []);

  const register = React.useCallback(async (payload: RegisterPayload): Promise<AuthUser> => {
    setStatus('loading');
    try {
      const session = await authApi.register(payload);
      setUser(session.user);
      setStatus('authenticated');
      return session.user;
    } catch (error) {
      setUser(null);
      setStatus('guest');
      throw error;
    }
  }, []);

  const logout = React.useCallback(async (): Promise<void> => {
    try {
      await authApi.logout();
      toast.success(strings.auth.signedOut);
    } catch {
      toast.success(strings.auth.signedOutLocally);
    } finally {
      setUser(null);
      setStatus('guest');
      router.push(routes.home);
    }
  }, [router]);

  const logoutAll = React.useCallback(async (): Promise<void> => {
    try {
      await authApi.logoutAll();
      toast.success(strings.auth.signedOutAll);
    } finally {
      setUser(null);
      setStatus('guest');
      router.push(routes.auth.login);
    }
  }, [router]);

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
      refreshUser,
      resendVerification,
    }),
    [user, status, login, register, logout, logoutAll, refreshUser, resendVerification],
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
