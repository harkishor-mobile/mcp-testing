import { escapeHtml } from '../../../common/utils/html-escape.util';
import {
  EMAIL_BRAND,
  EMAIL_COLORS,
  EMAIL_FONTS,
  sanitizeHttpsUrl,
} from './email.tokens';
import type { EmailBrandOptions, EmailSocialLink } from './email.types';

export interface EmailLayoutOptions {
  subject: string;
  preheader: string;
  contentHtml: string;
  brand?: EmailBrandOptions;
  /** Optional thin accent stripe below header (defaults to Terracotta). */
  headerAccentColor?: string;
}

function renderBrandLogo(logoUrl: string | null): string {
  if (logoUrl) {
    return `<img src="${escapeHtml(logoUrl)}" alt="${EMAIL_BRAND.name}" width="32" height="32" style="display:block;width:32px;height:32px;border-radius:8px;border:1px solid rgba(250,249,247,0.24);" />`;
  }
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;border-spacing:0;">
    <tr>
      <td align="center" valign="middle" width="32" height="32" style="width:32px;height:32px;background-color:${EMAIL_COLORS.deepEucalyptusDark};border:1px solid ${EMAIL_COLORS.luminousSage};border-radius:8px;font-family:${EMAIL_FONTS.heading};font-size:17px;font-weight:700;line-height:30px;color:${EMAIL_COLORS.bronze};text-align:center;">
        N
      </td>
    </tr>
  </table>`;
}

/**
 * Renders configured HTTPS social links only. Never renders fake placeholder buttons
 * or invents unconfigured social media URLs.
 */
function renderSocialLinks(socialLinks?: EmailSocialLink[]): string {
  const safeLinks = (socialLinks ?? [])
    .map((item) => {
      const url = sanitizeHttpsUrl(item.url);
      return url ? { ...item, url } : null;
    })
    .filter((item): item is EmailSocialLink => item !== null);

  if (safeLinks.length === 0) {
    return '';
  }

  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto 14px;border-collapse:collapse;">
    <tr>
      ${safeLinks
        .map(
          (item, idx) => `<td style="padding:0 ${idx === safeLinks.length - 1 ? '0' : '8px'} 0 0;">
            <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(item.label)}" style="display:inline-block;padding:5px 10px;border-radius:999px;border:1px solid ${EMAIL_COLORS.luminousSage};background-color:${EMAIL_COLORS.deepEucalyptusDark};font-family:${EMAIL_FONTS.body};font-size:11px;font-weight:600;line-height:14px;color:${EMAIL_COLORS.warmAlabaster};text-decoration:none;">${escapeHtml(item.label)}</a>
          </td>`,
        )
        .join('')}
    </tr>
  </table>`;
}

/**
 * Minimal, responsive, table-based email shell for Gmail, Outlook (MSO), and Apple Mail.
 * Inline CSS, zero JavaScript, hidden preheader, consistent NearKart header & footer.
 */
export function renderEmailLayout(options: EmailLayoutOptions): string {
  const brand = options.brand ?? {};
  const logoUrl = sanitizeHttpsUrl(brand.logoUrl);
  const copyrightYear = brand.copyrightYear ?? new Date().getUTCFullYear();
  const accentColor = options.headerAccentColor ?? EMAIL_COLORS.terracotta;
  const safePreheader = escapeHtml(options.preheader);
  const safeSubject = escapeHtml(options.subject);
  const socialHtml = renderSocialLinks(brand.socialLinks);

  const supportLine = brand.supportEmail
    ? `<p style="margin:8px 0 0;font-family:${EMAIL_FONTS.body};font-size:12px;line-height:18px;color:${EMAIL_COLORS.footerMuted};">Need help? <a href="mailto:${escapeHtml(brand.supportEmail)}" style="color:${EMAIL_COLORS.bronze};text-decoration:underline;">${escapeHtml(brand.supportEmail)}</a></p>`
    : '';

  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>${safeSubject}</title>
  <!--[if mso]>
  <noscript>
    <xml>
      <o:OfficeDocumentSettings>
        <o:PixelsPerInch>96</o:PixelsPerInch>
      </o:OfficeDocumentSettings>
    </xml>
  </noscript>
  <![endif]-->
  <style type="text/css">
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { -ms-interpolation-mode: bicubic; border: 0; height: auto; line-height: 100%; outline: none; text-decoration: none; }
    body { margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: ${EMAIL_COLORS.warmAlabaster}; }
    @media screen and (max-width: 600px) {
      .nk-container { width: 100% !important; max-width: 100% !important; border-radius: 14px !important; }
      .nk-outer-pad { padding: 12px 10px !important; }
      .nk-header-pad { padding: 18px 20px !important; border-radius: 14px 14px 0 0 !important; }
      .nk-card-pad { padding: 28px 20px !important; }
      .nk-footer-pad { padding: 22px 20px !important; border-radius: 0 0 14px 14px !important; }
      .nk-h1 { font-size: 24px !important; line-height: 30px !important; }
      .nk-otp-code { font-size: 28px !important; line-height: 34px !important; letter-spacing: 5px !important; }
      .nk-cta-table { width: 100% !important; }
      .nk-cta-btn { display: block !important; width: 100% !important; box-sizing: border-box !important; padding: 14px 20px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:${EMAIL_COLORS.warmAlabaster};font-family:${EMAIL_FONTS.body};color:${EMAIL_COLORS.textPrimary};">
  <div style="display:none;font-size:1px;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;mso-hide:all;">
    ${safePreheader}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  </div>

  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;background-color:${EMAIL_COLORS.warmAlabaster};border-collapse:collapse;">
    <tr>
      <td align="center" class="nk-outer-pad" style="padding:32px 16px;">
        <!--[if (gte mso 9)|(IE)]>
        <table role="presentation" align="center" border="0" cellspacing="0" cellpadding="0" width="560">
        <tr>
        <td align="center" valign="top" width="560">
        <![endif]-->
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" class="nk-container" style="max-width:560px;width:100%;margin:0 auto;border-collapse:separate;border-spacing:0;background-color:${EMAIL_COLORS.cardBackground};border-radius:16px;border:1px solid ${EMAIL_COLORS.divider};overflow:hidden;">

          <!-- Header -->
          <tr>
            <td class="nk-header-pad" style="background-color:${EMAIL_COLORS.deepEucalyptus};padding:22px 36px;border-radius:16px 16px 0 0;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;border-collapse:collapse;">
                <tr>
                  <td align="left" valign="middle" width="42" style="width:42px;padding:0;">
                    ${renderBrandLogo(logoUrl)}
                  </td>
                  <td align="left" valign="middle" style="padding:0;">
                    <span style="font-family:${EMAIL_FONTS.heading};font-size:20px;font-weight:700;line-height:24px;color:${EMAIL_COLORS.warmAlabaster};">
                      ${EMAIL_BRAND.name}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Accent bar -->
          <tr>
            <td style="padding:0;background-color:${accentColor};height:3px;font-size:0;line-height:0;">&nbsp;</td>
          </tr>

          <!-- Body -->
          <tr>
            <td class="nk-card-pad" style="padding:36px 36px 32px;background-color:${EMAIL_COLORS.cardBackground};">
              ${options.contentHtml}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td class="nk-footer-pad" style="background-color:${EMAIL_COLORS.deepEucalyptus};padding:24px 36px;border-radius:0 0 16px 16px;text-align:center;">
              ${socialHtml}
              <div style="font-family:${EMAIL_FONTS.heading};font-size:14px;font-weight:700;line-height:20px;color:${EMAIL_COLORS.bronze};">
                ${EMAIL_BRAND.footerTagline}
              </div>
              <p style="margin:6px 0 0;font-family:${EMAIL_FONTS.body};font-size:12px;line-height:18px;color:${EMAIL_COLORS.footerText};">
                ${EMAIL_BRAND.name} &middot; ${EMAIL_BRAND.location}
              </p>
              ${supportLine}
              <p style="margin:12px 0 0;font-family:${EMAIL_FONTS.body};font-size:11px;line-height:16px;color:${EMAIL_COLORS.footerMuted};">
                &copy; ${copyrightYear} ${EMAIL_BRAND.name}. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
        <!--[if (gte mso 9)|(IE)]>
        </td>
        </tr>
        </table>
        <![endif]-->
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Clean plain-text footer — tagline and location appear once.
 */
export function buildPlainTextFooter(brand?: EmailBrandOptions): string {
  const lines = [
    '',
    EMAIL_BRAND.signOffGreeting,
    EMAIL_BRAND.signOffTeam,
    '',
    '---',
    `${EMAIL_BRAND.name} · ${EMAIL_BRAND.footerTagline}`,
    EMAIL_BRAND.location,
  ];
  if (brand?.supportEmail) {
    lines.push(`Support: ${brand.supportEmail}`);
  }
  return lines.join('\n');
}
