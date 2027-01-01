import { escapeHtml } from '../../../common/utils/html-escape.util';
import {
  assertSixDigitOtp,
  EMAIL_BRAND,
  EMAIL_COLORS,
  EMAIL_FONTS,
  escapeMultilineHtml,
  sanitizeActionUrl,
  sanitizeHttpsUrl,
} from './email.tokens';

export type StatusTone = 'sage' | 'warm' | 'error';

const TONE_STYLES: Record<StatusTone, { bg: string; border: string; ink: string }> = {
  sage: {
    bg: EMAIL_COLORS.softSageSurface,
    border: EMAIL_COLORS.softSageBorder,
    ink: EMAIL_COLORS.deepEucalyptus,
  },
  warm: {
    bg: EMAIL_COLORS.softWarmSurface,
    border: EMAIL_COLORS.softWarmBorder,
    ink: EMAIL_COLORS.darkObsidian,
  },
  error: {
    bg: EMAIL_COLORS.softErrorSurface,
    border: EMAIL_COLORS.softErrorBorder,
    ink: EMAIL_COLORS.errorAccent,
  },
};

/**
 * Minimal status eyebrow label (replaces bulky decorative hero medallion boxes).
 */
export function renderStatusLabel(label: string, tone: StatusTone = 'sage'): string {
  const style = TONE_STYLES[tone];
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px;border-collapse:separate;border-spacing:0;">
    <tr>
      <td style="padding:4px 11px;background-color:${style.bg};border:1px solid ${style.border};border-radius:999px;font-family:${EMAIL_FONTS.body};font-size:11px;font-weight:700;line-height:15px;letter-spacing:0.6px;text-transform:uppercase;color:${style.ink};">
        ${escapeHtml(label)}
      </td>
    </tr>
  </table>`;
}

/**
 * Optional hero photo slot — renders ONLY when a validated absolute HTTPS URL is provided.
 * Zero empty placeholder cards when no image is supplied.
 */
export function renderOptionalImage(
  imageUrl: string | undefined,
  alt: string,
): string {
  const safeUrl = sanitizeHttpsUrl(imageUrl);
  if (!safeUrl) {
    return '';
  }
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;margin:0 0 20px;border-collapse:separate;border-spacing:0;">
    <tr>
      <td style="padding:0;border-radius:12px;overflow:hidden;border:1px solid ${EMAIL_COLORS.divider};">
        <img src="${escapeHtml(safeUrl)}" alt="${escapeHtml(alt)}" width="488" style="display:block;width:100%;max-width:488px;height:auto;max-height:220px;object-fit:cover;border-radius:12px;" />
      </td>
    </tr>
  </table>`;
}

/**
 * Clean left-aligned editorial Fraunces heading for fast scanning.
 */
export function renderHeading(title: string, marginBottom = 14): string {
  return `<h1 class="nk-h1" style="margin:0 0 ${marginBottom}px;font-family:${EMAIL_FONTS.heading};font-size:26px;font-weight:700;line-height:33px;letter-spacing:-0.25px;color:${EMAIL_COLORS.deepEucalyptus};">
  ${escapeHtml(title)}
</h1>`;
}

export function renderParagraph(text: string, marginBottom = 16): string {
  return `<p style="margin:0 0 ${marginBottom}px;font-family:${EMAIL_FONTS.body};font-size:15px;line-height:24px;color:${EMAIL_COLORS.textPrimary};">
  ${escapeMultilineHtml(text)}
</p>`;
}

/**
 * Quiet secondary note for expiry, security warnings, or support guidance.
 */
export function renderMutedNote(text: string, marginTop = 16): string {
  return `<p style="margin:${marginTop}px 0 0;font-family:${EMAIL_FONTS.body};font-size:13px;line-height:20px;color:${EMAIL_COLORS.textMuted};">
  ${escapeMultilineHtml(text)}
</p>`;
}

/**
 * Muted note that ends in a Help Center link, or in plain text when no help URL is configured.
 */
export function renderHelpNote(
  before: string,
  helpUrl: string | undefined,
  after = '',
  marginTop = 16,
): string {
  const safeUrl = sanitizeActionUrl(helpUrl);
  const label = escapeHtml(EMAIL_BRAND.helpLinkLabel);
  const link = safeUrl
    ? `<a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" style="color:${EMAIL_COLORS.deepEucalyptus};text-decoration:underline;">${label}</a>`
    : label;
  return `<p style="margin:${marginTop}px 0 0;font-family:${EMAIL_FONTS.body};font-size:13px;line-height:20px;color:${EMAIL_COLORS.textMuted};">
  ${escapeHtml(before)} ${link}${escapeHtml(after)}
</p>`;
}

/**
 * Plain, selectable 6-digit OTP displayed once as a single string for effortless copying.
 * - Preserves leading zeros (e.g. "004291").
 * - No individual digit boxes, no duplicate text, no fake email copy controls.
 */
export function renderOtpCode(otp: string): string {
  const safeOtp = assertSixDigitOtp(otp);
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;margin:24px 0 18px;border-collapse:separate;border-spacing:0;background-color:${EMAIL_COLORS.warmAlabaster};border:1px solid ${EMAIL_COLORS.divider};border-radius:12px;">
    <tr>
      <td align="center" style="padding:20px 24px;text-align:center;">
        <span class="nk-otp-code" style="display:inline-block;font-family:${EMAIL_FONTS.mono};font-size:32px;font-weight:700;line-height:38px;letter-spacing:6px;color:${EMAIL_COLORS.deepEucalyptus};user-select:all;-webkit-user-select:all;">${escapeHtml(safeOtp)}</span>
      </td>
    </tr>
  </table>`;
}

/**
 * Single crisp expiry & usage metadata line directly under the OTP boxes.
 */
export function renderOtpExpiryLine(expiryMinutes: number): string {
  return `<p style="margin:0 0 20px;font-family:${EMAIL_FONTS.body};font-size:13px;line-height:20px;color:${EMAIL_COLORS.textSecondary};">
  Expires in <strong style="color:${EMAIL_COLORS.deepEucalyptus};">${expiryMinutes} minutes</strong> &middot; Single-use code
</p>`;
}

/**
 * Bulletproof left-aligned Terracotta CTA button (6.18:1 Dark Obsidian ink on #C88A5B).
 * Returns empty string if no valid URL is provided so buttons never point nowhere.
 */
export function renderCtaButton(label: string, rawUrl?: string): string {
  const safeUrl = sanitizeActionUrl(rawUrl);
  if (!safeUrl) {
    return '';
  }
  const escapedUrl = escapeHtml(safeUrl);
  const escapedLabel = escapeHtml(label);
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="nk-cta-table" style="margin:22px 0 8px;border-collapse:separate;border-spacing:0;">
    <tr>
      <td align="center" bgcolor="${EMAIL_COLORS.terracotta}" style="background-color:${EMAIL_COLORS.terracotta};border:1px solid ${EMAIL_COLORS.terracottaBorder};border-radius:10px;">
        <!--[if mso]>
        <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${escapedUrl}" style="height:46px;v-text-anchor:middle;width:220px;" arcsize="22%" stroke="f" fillcolor="${EMAIL_COLORS.terracotta}">
          <w:anchorlock/>
          <center style="color:${EMAIL_COLORS.darkObsidian};font-family:Arial,sans-serif;font-size:14px;font-weight:bold;">${escapedLabel}</center>
        </v:roundrect>
        <![endif]-->
        <!--[if !mso]><!-->
        <a href="${escapedUrl}" target="_blank" rel="noopener noreferrer" class="nk-cta-btn" style="display:inline-block;padding:13px 28px;font-family:${EMAIL_FONTS.body};font-size:14px;font-weight:700;line-height:20px;color:${EMAIL_COLORS.darkObsidian};text-decoration:none;text-align:center;">
          ${escapedLabel}
        </a>
        <!--<![endif]-->
      </td>
    </tr>
  </table>`;
}

export interface DetailRow {
  label: string;
  value: string;
  emphasize?: boolean;
}

/**
 * Simple, scannable key-value details block without redundant outer card headers.
 */
export function renderDetailsTable(rows: DetailRow[]): string {
  const visibleRows = rows.filter((row) => row.value.trim().length > 0);
  if (visibleRows.length === 0) {
    return '';
  }

  const bodyRows = visibleRows
    .map((row, index) => {
      const borderStyle =
        index === visibleRows.length - 1 ? '' : `border-bottom:1px solid ${EMAIL_COLORS.divider};`;
      const valueWeight = row.emphasize ? '700' : '600';
      const valueColor = row.emphasize ? EMAIL_COLORS.deepEucalyptus : EMAIL_COLORS.textPrimary;
      return `<tr>
        <td valign="top" style="padding:10px 12px 10px 0;${borderStyle}font-family:${EMAIL_FONTS.body};font-size:13px;line-height:19px;color:${EMAIL_COLORS.textMuted};width:38%;">
          ${escapeHtml(row.label)}
        </td>
        <td valign="top" align="right" style="padding:10px 0 10px 12px;${borderStyle}font-family:${EMAIL_FONTS.body};font-size:14px;font-weight:${valueWeight};line-height:19px;color:${valueColor};text-align:right;">
          ${escapeHtml(row.value)}
        </td>
      </tr>`;
    })
    .join('');

  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;margin:18px 0 8px;border-collapse:separate;border-spacing:0;background-color:${EMAIL_COLORS.warmAlabaster};border:1px solid ${EMAIL_COLORS.divider};border-radius:12px;overflow:hidden;">
    <tr>
      <td style="padding:6px 18px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;border-collapse:collapse;">
          ${bodyRows}
        </table>
      </td>
    </tr>
  </table>`;
}

/**
 * Simple editorial sign-off (tagline appears once in footer to avoid repetition).
 */
export function renderSignOff(): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;margin:28px 0 0;border-collapse:collapse;">
    <tr>
      <td style="border-top:1px solid ${EMAIL_COLORS.divider};padding:18px 0 0;">
        <p style="margin:0;font-family:${EMAIL_FONTS.body};font-size:14px;line-height:22px;color:${EMAIL_COLORS.textSecondary};">
          ${EMAIL_BRAND.signOffGreeting}<br />
          <strong style="color:${EMAIL_COLORS.deepEucalyptus};font-weight:700;">${EMAIL_BRAND.signOffTeam}</strong>
        </p>
      </td>
    </tr>
  </table>`;
}
