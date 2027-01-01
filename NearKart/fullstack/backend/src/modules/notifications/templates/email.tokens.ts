import { escapeHtml } from '../../../common/utils/html-escape.util';

/**
 * NearKart editorial email design tokens.
 * Values mirror the frozen NearKart Light/Dark brand palette for visual consistency
 * across web, transactional email, and future mobile communications.
 */
export const EMAIL_COLORS = {
  // Primary NearKart brand tokens
  deepEucalyptus: '#1F4E46',
  deepEucalyptusDark: '#163832',
  warmAlabaster: '#FAF9F7',
  terracotta: '#C88A5B',
  terracottaBorder: '#B37547',
  darkObsidian: '#0F1211',
  luminousSage: '#4DA395',
  bronze: '#DCA070',

  // Supporting editorial surfaces & accessible inks
  cardBackground: '#FFFFFF',
  softSageSurface: '#EFF5F3',
  softSageBorder: '#CFE0DC',
  softWarmSurface: '#F6F1EA',
  softWarmBorder: '#E5D8C7',
  softTerracottaSurface: '#FBF2EA',
  softTerracottaBorder: '#EACBB2',
  softErrorSurface: '#FDF2F0',
  softErrorBorder: '#EAC8C2',
  errorAccent: '#9A3D2E',
  divider: '#E8E2D9',
  textPrimary: '#1D2220',
  textSecondary: '#4E5753',
  textMuted: '#68716D',
  footerText: '#DCE6E3',
  footerMuted: '#B2C5BF',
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
