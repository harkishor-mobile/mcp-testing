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

export type IllustrationTone = 'sage' | 'warm' | 'error';

export interface HeroIllustrationOptions {
  tone: IllustrationTone;
  /** Short typographic emblem rendered in email-safe HTML when no HTTPS image is configured. */
  symbol: string;
  /** Small eyebrow label below the medallion. */
  eyebrow: string;
  /** Accessible alt text for optional HTTPS asset. */
  alt: string;
  /** Optional absolute HTTPS illustration URL (production Cloudinary asset). */
  imageUrl?: string;
}

const TONE_PALETTES: Record<
  IllustrationTone,
  { surface: string; border: string; ring: string; ink: string; accent: string }
> = {
  sage: {
    surface: EMAIL_COLORS.softSageSurface,
    border: EMAIL_COLORS.softSageBorder,
    ring: EMAIL_COLORS.deepEucalyptus,
    ink: EMAIL_COLORS.deepEucalyptus,
    accent: EMAIL_COLORS.luminousSage,
  },
  warm: {
    surface: EMAIL_COLORS.softWarmSurface,
    border: EMAIL_COLORS.softWarmBorder,
    ring: EMAIL_COLORS.terracotta,
    ink: EMAIL_COLORS.deepEucalyptus,
    accent: EMAIL_COLORS.bronze,
  },
  error: {
    surface: EMAIL_COLORS.softErrorSurface,
    border: EMAIL_COLORS.softErrorBorder,
    ring: EMAIL_COLORS.errorAccent,
    ink: EMAIL_COLORS.errorAccent,
    accent: EMAIL_COLORS.terracotta,
  },
};

/**
 * Editorial hero illustration medallion with soft abstract decorative bands.
 * Renders an `<img>` when a validated HTTPS URL is supplied; otherwise renders a crisp
 * email-client-safe table/CSS illustration (zero inline SVG, zero broken images).
 */
export function renderHeroIllustration(options: HeroIllustrationOptions): string {
  const palette = TONE_PALETTES[options.tone];
  const safeImageUrl = sanitizeHttpsUrl(options.imageUrl);

  const visual = safeImageUrl
    ? `<img src="${escapeHtml(safeImageUrl)}" alt="${escapeHtml(options.alt)}" width="128" style="display:block;width:128px;max-width:100%;height:auto;margin:0 auto;border-radius:14px;" />`
    : `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto;border-collapse:separate;border-spacing:0;">
        <tr>
          <td width="20" valign="bottom" style="width:20px;padding:0 8px 6px 0;text-align:right;font-size:12px;line-height:12px;color:${palette.accent};">&#10022;</td>
          <td align="center" valign="middle" width="76" height="76" style="width:76px;height:76px;border-radius:38px;background-color:${EMAIL_COLORS.cardBackground};border:2px solid ${palette.ring};font-family:${EMAIL_FONTS.heading};font-size:30px;font-weight:700;line-height:72px;color:${palette.ink};text-align:center;">
            ${escapeHtml(options.symbol)}
          </td>
          <td width="20" valign="top" style="width:20px;padding:6px 0 0 8px;text-align:left;font-size:11px;line-height:11px;color:${EMAIL_COLORS.terracotta};">&#9679;</td>
        </tr>
      </table>`;

  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;margin:0 0 24px;border-collapse:separate;border-spacing:0;background-color:${palette.surface};border:1px solid ${palette.border};border-radius:14px;overflow:hidden;">
    <tr>
      <td align="center" style="padding:22px 20px 18px;text-align:center;border-radius:14px;">
        ${visual}
        <div style="margin:12px 0 0;font-family:${EMAIL_FONTS.body};font-size:11px;font-weight:700;line-height:15px;letter-spacing:1.3px;text-transform:uppercase;color:${palette.ink};">
          ${escapeHtml(options.eyebrow)}
        </div>
      </td>
    </tr>
  </table>`;
}

/**
 * Editorial Fraunces serif heading with optional centered alignment.
 */
export function renderHeading(title: string, subtitle?: string): string {
  const subtitleHtml = subtitle
    ? `<p style="margin:10px 0 0;font-family:${EMAIL_FONTS.body};font-size:15px;line-height:24px;color:${EMAIL_COLORS.textSecondary};text-align:center;">${escapeMultilineHtml(subtitle)}</p>`
    : '';
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;margin:0 0 20px;border-collapse:collapse;">
    <tr>
      <td align="center" style="text-align:center;">
        <h1 class="nk-h1" style="margin:0;font-family:${EMAIL_FONTS.heading};font-size:29px;font-weight:700;line-height:36px;letter-spacing:-0.3px;color:${EMAIL_COLORS.deepEucalyptus};text-align:center;">
          ${escapeHtml(title)}
        </h1>
        ${subtitleHtml}
      </td>
    </tr>
  </table>`;
}

export function renderParagraph(text: string, marginBottom = 16): string {
  return `<p style="margin:0 0 ${marginBottom}px;font-family:${EMAIL_FONTS.body};font-size:15px;line-height:25px;color:${EMAIL_COLORS.textPrimary};">
  ${escapeMultilineHtml(text)}
</p>`;
}

/**
 * Six-digit OTP rendered in individual rounded boxes.
 * - Preserves leading zeros (e.g. "004291").
 * - Selectable plain digits (`user-select: all`) for easy manual copy.
 * - Zero JavaScript clipboard code (Gmail/Outlook/Apple Mail safe).
 */
export function renderOtpBoxes(otp: string, label = 'Your one-time verification code'): string {
  const safeOtp = assertSixDigitOtp(otp);
  const digits = safeOtp.split('');

  const digitCells = digits
    .map((digit, index) => {
      const gap =
        index < digits.length - 1
          ? `<td class="nk-otp-gap" width="10" style="width:10px;font-size:0;line-height:0;">&nbsp;</td>`
          : '';
      return `<td class="nk-otp-cell" align="center" valign="middle" width="52" height="60" style="width:52px;height:60px;background-color:${EMAIL_COLORS.cardBackground};border:1.5px solid ${EMAIL_COLORS.deepEucalyptus};border-radius:12px;font-family:${EMAIL_FONTS.mono};font-size:28px;font-weight:700;line-height:60px;color:${EMAIL_COLORS.deepEucalyptus};text-align:center;user-select:all;-webkit-user-select:all;">${escapeHtml(digit)}</td>${gap}`;
    })
    .join('');

  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;margin:6px 0 22px;border-collapse:separate;border-spacing:0;background-color:${EMAIL_COLORS.softWarmSurface};border:1px solid ${EMAIL_COLORS.softWarmBorder};border-radius:14px;overflow:hidden;">
    <tr>
      <td align="center" style="padding:20px 12px 18px;text-align:center;border-radius:14px;">
        <div style="margin:0 0 12px;font-family:${EMAIL_FONTS.body};font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:${EMAIL_COLORS.textSecondary};">
          ${escapeHtml(label)}
        </div>
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto;border-collapse:separate;border-spacing:0;">
          <tr>
            ${digitCells}
          </tr>
        </table>
        <p style="margin:12px 0 0;font-family:${EMAIL_FONTS.body};font-size:12px;line-height:18px;color:${EMAIL_COLORS.textMuted};">
          Full code: <span style="font-family:${EMAIL_FONTS.mono};font-weight:700;letter-spacing:2px;color:${EMAIL_COLORS.deepEucalyptus};user-select:all;-webkit-user-select:all;">${escapeHtml(safeOtp)}</span> &nbsp;&middot;&nbsp; Tap or select to copy
        </p>
      </td>
    </tr>
  </table>`;
}

/**
 * Bulletproof table-based Terracotta CTA button.
 * Uses Dark Obsidian (#0F1211) text on Terracotta (#C88A5B) for 6.18:1 WCAG AA+ contrast.
 */
export function renderCtaButton(label: string, rawUrl: string): string {
  const safeUrl = sanitizeActionUrl(rawUrl);
  if (!safeUrl) {
    return '';
  }
  const escapedUrl = escapeHtml(safeUrl);
  const escapedLabel = escapeHtml(label);
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;margin:22px 0 24px;border-collapse:collapse;">
    <tr>
      <td align="center" style="text-align:center;">
        <!--[if mso]>
        <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${escapedUrl}" style="height:48px;v-text-anchor:middle;width:240px;" arcsize="22%" stroke="f" fillcolor="${EMAIL_COLORS.terracotta}">
          <w:anchorlock/>
          <center style="color:${EMAIL_COLORS.darkObsidian};font-family:Arial,sans-serif;font-size:15px;font-weight:bold;">${escapedLabel}</center>
        </v:roundrect>
        <![endif]-->
        <!--[if !mso]><!-->
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto;border-collapse:separate;border-spacing:0;">
          <tr>
            <td align="center" bgcolor="${EMAIL_COLORS.terracotta}" style="background-color:${EMAIL_COLORS.terracotta};border:1px solid ${EMAIL_COLORS.terracottaBorder};border-radius:10px;">
              <a href="${escapedUrl}" target="_blank" rel="noopener noreferrer" class="nk-cta-btn" style="display:inline-block;padding:14px 34px;font-family:${EMAIL_FONTS.body};font-size:15px;font-weight:700;line-height:20px;color:${EMAIL_COLORS.darkObsidian};text-decoration:none;text-align:center;letter-spacing:0.1px;">
                ${escapedLabel}
              </a>
            </td>
          </tr>
        </table>
        <!--<![endif]-->
      </td>
    </tr>
  </table>`;
}

export interface InfoPanelOptions {
  tone: 'sage' | 'warm' | 'error';
  title: string;
  body: string;
}

/**
 * Reusable notification / security notice panel with a clean left accent bar.
 */
export function renderInfoPanel(options: InfoPanelOptions): string {
  const palette = TONE_PALETTES[options.tone];
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;margin:16px 0;border-collapse:separate;border-spacing:0;background-color:${palette.surface};border:1px solid ${palette.border};border-left:4px solid ${palette.ring};border-radius:12px;overflow:hidden;">
    <tr>
      <td style="padding:14px 16px;">
        <div style="margin:0 0 4px;font-family:${EMAIL_FONTS.body};font-size:12px;font-weight:700;line-height:17px;letter-spacing:0.4px;text-transform:uppercase;color:${palette.ink};">
          ${escapeHtml(options.title)}
        </div>
        <p style="margin:0;font-family:${EMAIL_FONTS.body};font-size:13px;line-height:20px;color:${EMAIL_COLORS.textSecondary};">
          ${escapeMultilineHtml(options.body)}
        </p>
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
 * Crisp responsive summary table for booking, order, and payment details.
 */
export function renderDetailsTable(rows: DetailRow[], title?: string): string {
  const visibleRows = rows.filter((row) => row.value.trim().length > 0);
  if (visibleRows.length === 0) {
    return '';
  }

  const headerRow = title
    ? `<tr>
        <td colspan="2" style="padding:0 0 12px;border-bottom:1px solid ${EMAIL_COLORS.divider};font-family:${EMAIL_FONTS.body};font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:${EMAIL_COLORS.deepEucalyptus};">
          ${escapeHtml(title)}
        </td>
      </tr>`
    : '';

  const bodyRows = visibleRows
    .map((row, index) => {
      const borderStyle =
        index === visibleRows.length - 1 ? '' : `border-bottom:1px solid ${EMAIL_COLORS.divider};`;
      const valueWeight = row.emphasize ? '700' : '600';
      const valueColor = row.emphasize ? EMAIL_COLORS.deepEucalyptus : EMAIL_COLORS.textPrimary;
      const valueSize = row.emphasize ? '16px' : '14px';
      return `<tr>
        <td valign="top" style="padding:11px 12px 11px 0;${borderStyle}font-family:${EMAIL_FONTS.body};font-size:13px;line-height:19px;color:${EMAIL_COLORS.textMuted};width:42%;">
          ${escapeHtml(row.label)}
        </td>
        <td valign="top" align="right" style="padding:11px 0 11px 12px;${borderStyle}font-family:${EMAIL_FONTS.body};font-size:${valueSize};font-weight:${valueWeight};line-height:19px;color:${valueColor};text-align:right;">
          ${escapeHtml(row.value)}
        </td>
      </tr>`;
    })
    .join('');

  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;margin:16px 0 20px;border-collapse:separate;border-spacing:0;background-color:${EMAIL_COLORS.warmAlabaster};border:1px solid ${EMAIL_COLORS.divider};border-radius:14px;overflow:hidden;">
    <tr>
      <td style="padding:18px 20px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;border-collapse:collapse;">
          ${headerRow}
          ${bodyRows}
        </table>
      </td>
    </tr>
  </table>`;
}

export interface ServiceShowcaseOptions {
  imageUrl?: string;
  imageAlt: string;
  businessName: string;
  serviceName: string;
  location: string;
}

/**
 * Editorial business/service card for Booking Confirmation emails.
 * Keeps business name, service name, and location fully readable when images are blocked.
 */
export function renderServiceShowcaseCard(options: ServiceShowcaseOptions): string {
  const safeImageUrl = sanitizeHttpsUrl(options.imageUrl);
  const imageBanner = safeImageUrl
    ? `<tr>
        <td style="padding:0;background-color:${EMAIL_COLORS.softSageSurface};border-radius:14px 14px 0 0;overflow:hidden;">
          <img src="${escapeHtml(safeImageUrl)}" alt="${escapeHtml(options.imageAlt)}" width="520" style="display:block;width:100%;max-width:520px;height:auto;max-height:220px;object-fit:cover;border-radius:14px 14px 0 0;" />
        </td>
      </tr>`
    : `<tr>
        <td align="center" style="padding:26px 20px;background-color:${EMAIL_COLORS.softSageSurface};border-bottom:1px solid ${EMAIL_COLORS.softSageBorder};border-radius:14px 14px 0 0;text-align:center;">
          <div style="font-family:${EMAIL_FONTS.body};font-size:10px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:${EMAIL_COLORS.deepEucalyptus};">
            Reserved Appointment
          </div>
          <div style="margin:6px 0 0;font-family:${EMAIL_FONTS.heading};font-size:20px;font-weight:700;line-height:26px;color:${EMAIL_COLORS.deepEucalyptus};">
            ${escapeHtml(options.serviceName)}
          </div>
        </td>
      </tr>`;

  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;margin:6px 0 18px;border-collapse:separate;border-spacing:0;background-color:${EMAIL_COLORS.cardBackground};border:1px solid ${EMAIL_COLORS.divider};border-radius:14px;overflow:hidden;">
    ${imageBanner}
    <tr>
      <td style="padding:16px 20px;">
        <div style="font-family:${EMAIL_FONTS.heading};font-size:18px;font-weight:700;line-height:24px;color:${EMAIL_COLORS.deepEucalyptus};">
          ${escapeHtml(options.serviceName)}
        </div>
        <div style="margin:4px 0 0;font-family:${EMAIL_FONTS.body};font-size:14px;font-weight:600;line-height:20px;color:${EMAIL_COLORS.textPrimary};">
          ${escapeHtml(options.businessName)}
        </div>
        <div style="margin:2px 0 0;font-family:${EMAIL_FONTS.body};font-size:13px;line-height:19px;color:${EMAIL_COLORS.textMuted};">
          ${escapeHtml(options.location)}
        </div>
      </td>
    </tr>
  </table>`;
}

/**
 * Shared editorial sign-off section rendered at the end of every template.
 */
export function renderSignOff(): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;margin:26px 0 0;border-collapse:collapse;">
    <tr>
      <td style="border-top:1px solid ${EMAIL_COLORS.divider};padding:20px 0 0;">
        <p style="margin:0;font-family:${EMAIL_FONTS.body};font-size:14px;line-height:22px;color:${EMAIL_COLORS.textSecondary};">
          ${EMAIL_BRAND.signOffGreeting}<br />
          <strong style="color:${EMAIL_COLORS.deepEucalyptus};font-weight:700;">${EMAIL_BRAND.signOffTeam}</strong>
        </p>
        <p style="margin:6px 0 0;font-family:${EMAIL_FONTS.heading};font-size:13px;font-style:italic;line-height:20px;color:${EMAIL_COLORS.terracotta};">
          ${EMAIL_BRAND.footerTagline}
        </p>
      </td>
    </tr>
  </table>`;
}
