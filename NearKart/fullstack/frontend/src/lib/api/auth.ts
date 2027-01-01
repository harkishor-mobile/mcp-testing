import { api } from '@/lib/api-client';
import { pendingSignOut } from '@/lib/session-sync';
import { tokenManager } from '@/lib/token-manager';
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

function startSession(session: AuthSessionResponse): AuthSessionResponse {
  // Ends whatever this page still held, including a session restore that is still running.
  tokenManager.clearTokens();
  tokenManager.setTokens(session);
  pendingSignOut.set(false);
  return session;
}

export const authApi = {
  async register(payload: RegisterPayload): Promise<AuthSessionResponse> {
    return startSession(
      await api.post<AuthSessionResponse>('/auth/register', payload, { skipAuth: true }),
    );
  },

  async login(payload: LoginPayload): Promise<AuthSessionResponse> {
    return startSession(
      await api.post<AuthSessionResponse>('/auth/login', payload, { skipAuth: true }),
    );
  },

  /**
   * Public logout endpoint — works even when the 15m access JWT has expired.
   * Clears the local token first, so a token refresh still in flight cannot restore the session.
   * The server revokes the session family and deletes the cookie.
   */
  async logout(): Promise<void> {
    tokenManager.clearTokens();
    // Stays set until the server confirms, and the next page load tries again.
    pendingSignOut.set(true);
    await api.post<undefined>('/auth/logout', undefined, { skipAuth: true });
    pendingSignOut.set(false);
  },

  async logoutAll(): Promise<{ sessionsRevoked: boolean }> {
    try {
      const result = await api.post<{ sessionsRevoked: boolean }>('/auth/logout-all');
      tokenManager.clearTokens();
      return result;
    } catch (error) {
      await authApi.logout().catch(() => undefined);
      throw error;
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
    const response = await api.post<ChangePasswordResponse>('/auth/change-password', payload);

    if (response.accessToken && response.tokenType && response.expiresIn) {
      tokenManager.setTokens({
        accessToken: response.accessToken,
        tokenType: response.tokenType,
        expiresIn: response.expiresIn,
      });
    } else if (response.sessionsRevoked) {
      tokenManager.clearTokens();
    }

    return response;
  },
};
