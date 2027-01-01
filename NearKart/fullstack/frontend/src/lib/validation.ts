/** Client-side checks mirroring the backend auth DTO limits. The backend stays authoritative. */
import { strings } from '@/config/strings';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(value: string): string | undefined {
  const email = value.trim();
  if (!email) return strings.validation.emailRequired;
  if (email.length > 255 || !EMAIL_PATTERN.test(email)) {
    return strings.validation.emailInvalid;
  }
  return undefined;
}

export function validateNewPassword(value: string): string | undefined {
  if (value.length < 8) return strings.validation.passwordTooShort;
  if (value.length > 128) return strings.validation.passwordTooLong;
  return undefined;
}

export function validateMatch(value: string, expected: string): string | undefined {
  return value === expected ? undefined : strings.validation.passwordMismatch;
}

export function validateName(value: string, requiredMessage: string): string | undefined {
  const name = value.trim();
  if (!name) return requiredMessage;
  if (name.length > 100) return strings.validation.nameTooLong;
  return undefined;
}

export function validateOtp(value: string): string | undefined {
  return /^\d{6}$/.test(value.trim()) ? undefined : strings.validation.otpInvalid;
}

export function validateOptionalPhone(value: string): string | undefined {
  const phone = value.trim();
  if (!phone) return undefined;
  if (phone.length > 30) return strings.validation.phoneTooLong;
  return undefined;
}
