/**
 * Pure, storage-free 6-digit OTP helpers used by <OtpInput /> and auth forms.
 * Preserves leading zeros (e.g. "004291") and strips all non-numeric characters.
 */

export const OTP_LENGTH = 6;

export function sanitizeOtpDigits(raw: string, length = OTP_LENGTH): string {
  return raw.replace(/\D/g, '').slice(0, length);
}

export function splitOtpDigits(value: string, length = OTP_LENGTH): string[] {
  const clean = sanitizeOtpDigits(value, length);
  return Array.from({ length }, (_, index) => clean[index] ?? '');
}

export function updateOtpDigitAt(
  current: string,
  index: number,
  rawInput: string,
  length = OTP_LENGTH,
): string {
  const chars = splitOtpDigits(current, length);
  const digits = rawInput.replace(/\D/g, '');
  if (!digits) {
    chars[index] = '';
    return chars.join('');
  }
  for (let offset = 0; offset < digits.length && index + offset < length; offset += 1) {
    chars[index + offset] = digits[offset] ?? '';
  }
  return chars.join('');
}

export function clearOtpDigitAt(current: string, index: number, length = OTP_LENGTH): string {
  const chars = splitOtpDigits(current, length);
  if (index >= 0 && index < length) {
    chars[index] = '';
  }
  return chars.join('');
}
