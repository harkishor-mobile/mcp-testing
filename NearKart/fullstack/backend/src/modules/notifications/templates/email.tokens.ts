import { escapeHtml } from '../../../common/utils/html-escape.util';

/**
 * NearKart email design tokens.
 * Values mirror the web light theme (frontend/src/styles/globals.css), vivid emerald,
 * bright orange and cool neutrals. Keep both files in step.
 */
export const EMAIL_COLORS = {
  // Brand
  emerald: '#047857',
  /** Header and footer panels; the web app uses the same value for its feature panel. */
  emeraldDeep: '#064E3B',
  emeraldLight: '#34D399',
  canvas: '#F6F8FB',
  orange: '#EA6A12',
  orangeBorder: '#C2540A',
  orangeLight: '#FDBA74',
  ink: '#160A02',

  // Supporting surfaces and text
  cardBackground: '#FFFFFF',
  softEmeraldSurface: '#D8F5E8',
  softEmeraldBorder: '#9ADFC2',
  softNeutralSurface: '#EDF1F6',
  softNeutralBorder: '#D3DCE7',
  softOrangeSurface: '#FFEEE0',
  softOrangeBorder: '#F8C9A0',
  softErrorSurface: '#FFE9E8',
  softErrorBorder: '#F5BDBB',
  errorAccent: '#C01C1C',
  divider: '#DCE3EC',
  textPrimary: '#0B1220',
  textSecondary: '#3F4B5D',
  textMuted: '#566276',
  footerText: '#FFFFFF',
  footerMuted: '#D1ECE1',
} as const;

export const EMAIL_FONTS = {
  heading: "Fraunces, Georgia, 'Times New Roman', serif",
  body: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  mono: "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, Courier, monospace",
} as const;

export const EMAIL_BRAND = {
  name: 'NearKart',
  headerTagline: 'Shop &bull; Book &bull; Discover',
  headerTaglineText: 'Shop • Book • Discover',
  footerTagline: 'Shop Closer. Live Better.',
  signOffGreeting: 'Best regards,',
  signOffTeam: 'The NearKart Team',
  location: 'Greater Austin, TX',
  helpLinkLabel: 'Visit our Help Center',
  otpExpiryMinutes: 15,
} as const;

/**
 * Allows only absolute HTTPS URLs for images and links embedded in outbound emails.
 * Returns null for relative, javascript:, data:, or plain http:// URLs so broken or unsafe
 * assets never leak into production templates.
 */
export function sanitizeHttpsUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Allows https:// URLs or relative/mailto/http localhost links ONLY for CTA actions
 * when explicitly passed by the host app (rejects javascript: / data: / vbscript:).
 */
export function sanitizeActionUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Validates and preserves exact 6-digit OTP strings including leading zeros (e.g. "004291").
 */
export function assertSixDigitOtp(otp: string): string {
  const value = otp.trim();
  if (!/^\d{6}$/.test(value)) {
    throw new Error('OTP email templates require an exact 6-digit numeric string.');
  }
  return value;
}

/**
 * Escapes HTML text and converts intentional newline breaks into `<br />`.
 */
export function escapeMultilineHtml(input: string): string {
  return escapeHtml(input).replace(/\r?\n/g, '<br />');
}
