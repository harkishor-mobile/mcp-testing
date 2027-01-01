import type { AuthTokenPair, UserRole } from '@/types/api';

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: UserRole;
  avatarUrl: string | null;
  emailVerified: boolean;
  hasBusiness: boolean;
  createdAt: string;
}

export interface AuthSessionResponse extends AuthTokenPair {
  user: AuthUser;
}

export interface RegisterPayload {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: 'CUSTOMER' | 'BUSINESS_OWNER';
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface VerifyResetOtpPayload {
  email: string;
  otp: string;
}

export interface VerifyResetOtpResponse {
  resetToken: string;
  expiresIn: number;
}

export interface ResetPasswordPayload {
  token: string;
  newPassword: string;
}

export interface VerifyEmailPayload {
  email: string;
  otp: string;
}

export interface VerifyEmailResponse {
  emailVerified: boolean;
  alreadyVerified: boolean;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
  refreshToken?: string;
}

export interface ChangePasswordResponse {
  accessToken?: string;
  refreshToken?: string;
  tokenType?: 'Bearer';
  expiresIn?: number;
  sessionsRevoked?: boolean;
}

export interface UpdateProfilePayload {
  firstName?: string;
  lastName?: string;
  /** `null` clears the stored number. */
  phone?: string | null;
}
