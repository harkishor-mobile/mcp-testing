import { api } from '@/lib/api-client';
import { tokenManager } from '@/lib/token-manager';
import type { AuthTokenPair } from '@/types/api';
import type {
  AuthSessionResponse,
  AuthUser,
  ChangePasswordPayload,
  ChangePasswordResponse,
  LoginPayload,
  RegisterPayload,
  ResetPasswordPayload,
  VerifyEmailPayload,
  VerifyEmailResponse,
  VerifyResetOtpPayload,
  VerifyResetOtpResponse,
} from '@/types/auth';

export const authApi = {
  async register(payload: RegisterPayload): Promise<AuthSessionResponse> {
    const session = await api.post<AuthSessionResponse>('/auth/register', payload, {
      skipAuth: true,
    });
    tokenManager.setTokens(session);
    return session;
  },

  async login(payload: LoginPayload): Promise<AuthSessionResponse> {
    const session = await api.post<AuthSessionResponse>('/auth/login', payload, {
      skipAuth: true,
    });
    tokenManager.setTokens(session);
    return session;
  },

  async refresh(refreshToken: string): Promise<AuthTokenPair> {
    const rotated = await api.post<AuthTokenPair>(
      '/auth/refresh',
      { refreshToken },
      { skipAuth: true },
    );
    tokenManager.setTokens(rotated);
    return rotated;
  },

  /**
   * Public logout endpoint — works even when the 15m access JWT has expired.
   * Always clears local in-memory tokens regardless of network outcome.
   */
  async logout(): Promise<void> {
    const refreshToken = tokenManager.getRefreshToken();
    try {
      if (refreshToken) {
        await api.post<Record<string, never>>(
          '/auth/logout',
          { refreshToken },
          { skipAuth: true },
        );
      }
    } finally {
      tokenManager.clearTokens();
    }
  },

  async logoutAll(): Promise<{ sessionsRevoked: boolean }> {
    try {
      return await api.post<{ sessionsRevoked: boolean }>('/auth/logout-all');
    } finally {
      tokenManager.clearTokens();
    }
  },

  getMe(signal?: AbortSignal): Promise<AuthUser> {
    return api.get<AuthUser>('/auth/me', { signal });
  },

  resendVerification(): Promise<{ sent: boolean }> {
    return api.post<{ sent: boolean }>('/auth/resend-verification');
  },

  verifyEmail(payload: VerifyEmailPayload): Promise<VerifyEmailResponse> {
    return api.post<VerifyEmailResponse>('/auth/verify-email', payload, { skipAuth: true });
  },

  async forgotPassword(email: string): Promise<void> {
    await api.post<Record<string, never>>('/auth/forgot-password', { email }, { skipAuth: true });
  },

  verifyResetOtp(payload: VerifyResetOtpPayload): Promise<VerifyResetOtpResponse> {
    return api.post<VerifyResetOtpResponse>('/auth/verify-reset-otp', payload, {
      skipAuth: true,
    });
  },

  /** The backend revokes every session, so any local tokens are cleared as well. */
  async resetPassword(payload: ResetPasswordPayload): Promise<void> {
    await api.post<{ sessionsRevoked: boolean }>('/auth/reset-password', payload, {
      skipAuth: true,
    });
    tokenManager.clearTokens();
  },

  async changePassword(payload: ChangePasswordPayload): Promise<ChangePasswordResponse> {
    // Rotate an expired access token first. Otherwise the automatic 401 retry would resend a body
    // holding the already-rotated refresh token, and the backend would end this session too.
    await authApi.getMe();
    const currentRefresh = payload.refreshToken ?? tokenManager.getRefreshToken() ?? undefined;
    const response = await api.post<ChangePasswordResponse>('/auth/change-password', {
      currentPassword: payload.currentPassword,
      newPassword: payload.newPassword,
      ...(currentRefresh ? { refreshToken: currentRefresh } : {}),
    });

    if (response.accessToken && response.refreshToken && response.tokenType && response.expiresIn) {
      tokenManager.setTokens({
        accessToken: response.accessToken,
        refreshToken: response.refreshToken,
        tokenType: response.tokenType,
        expiresIn: response.expiresIn,
      });
    } else if (response.sessionsRevoked) {
      tokenManager.clearTokens();
    }

    return response;
  },
};
