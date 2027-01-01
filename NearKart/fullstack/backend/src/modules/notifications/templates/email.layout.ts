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
  /** Decorative accent stripe beneath the header for subtle editorial warmth. */
  headerAccentColor?: string;
}

function renderBrandLogo(logoUrl: string | null): string {
  if (logoUrl) {
    return `<img src="${escapeHtml(logoUrl)}" alt="${EMAIL_BRAND.name}" width="36" height="36" style="display:block;width:36px;height:36px;border-radius:10px;border:1px solid rgba(250,249,247,0.28);object-fit:cover;" />`;
  }
  // Email-safe monogram tile (renders cleanly in Gmail, Outlook & Apple Mail even with images blocked)
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
    <tr>
      <td align="center" valign="middle" width="38" height="38" style="width:38px;height:38px;background-color:${EMAIL_COLORS.deepEucalyptusDark};border:1px solid ${EMAIL_COLORS.luminousSage};border-radius:11px;font-family:${EMAIL_FONTS.heading};font-size:19px;font-weight:700;line-height:38px;color:${EMAIL_COLORS.bronze};text-align:center;">
        N
      </td>
    </tr>
  </table>`;
}

function renderSocialLinks(socialLinks?: EmailSocialLink[]): string {
  const safeLinks = (socialLinks ?? [])
    .map((item) => {
      const url = sanitizeHttpsUrl(item.url);
      return url ? { ...item, url } : null;
    })
    .filter((item): item is EmailSocialLink => item !== null);

  if (safeLinks.length === 0) {
    // Non-invented placeholder indicators so footer stays balanced until real social URLs exist.
    const placeholders = [
      { label: 'Instagram', monogram: 'IG' },
      { label: 'Facebook', monogram: 'FB' },
      { label: 'X', monogram: 'X' },
    ];
    return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto;border-collapse:collapse;">
      <tr>
        ${placeholders
          .map(
            (item, idx) => `<td style="padding:0 ${idx === placeholders.length - 1 ? '0' : '8px'} 0 0;">
              <span title="${escapeHtml(item.label)}" aria-label="${escapeHtml(item.label)}" style="display:inline-block;width:30px;height:30px;line-height:30px;border-radius:999px;border:1px solid rgba(178,197,191,0.38);font-family:${EMAIL_FONTS.body};font-size:10px;font-weight:700;letter-spacing:0.6px;color:${EMAIL_COLORS.footerMuted};text-align:center;">${escapeHtml(item.monogram)}</span>
            </td>`,
          )
          .join('')}
      </tr>
    </table>`;
  }

  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto;border-collapse:collapse;">
    <tr>
      ${safeLinks
        .map(
          (item, idx) => `<td style="padding:0 ${idx === safeLinks.length - 1 ? '0' : '8px'} 0 0;">
            <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(item.label)}" style="display:inline-block;width:30px;height:30px;line-height:30px;border-radius:999px;border:1px solid ${EMAIL_COLORS.luminousSage};background-color:${EMAIL_COLORS.deepEucalyptusDark};font-family:${EMAIL_FONTS.body};font-size:10px;font-weight:700;letter-spacing:0.6px;color:${EMAIL_COLORS.warmAlabaster};text-align:center;text-decoration:none;">${escapeHtml(item.monogram)}</a>
          </td>`,
        )
        .join('')}
    </tr>
  </table>`;
}

/**
 * Shared responsive, table-based email shell compatible with Gmail, Outlook (MSO),
 * and Apple Mail. Uses inline CSS, zero JavaScript, hidden preheader text,
 * Deep Eucalyptus header/footer, Warm Alabaster canvas, and rounded content card.
 */
export function renderEmailLayout(options: EmailLayoutOptions): string {
  const brand = options.brand ?? {};
  const logoUrl = sanitizeHttpsUrl(brand.logoUrl);
  const copyrightYear = brand.copyrightYear ?? new Date().getUTCFullYear();
  const accentColor = options.headerAccentColor ?? EMAIL_COLORS.terracotta;
  const safePreheader = escapeHtml(options.preheader);
  const safeSubject = escapeHtml(options.subject);

  const supportLine = brand.supportEmail
    ? `<p style="margin:10px 0 0;font-family:${EMAIL_FONTS.body};font-size:12px;line-height:18px;color:${EMAIL_COLORS.footerMuted};">Need help? <a href="mailto:${escapeHtml(brand.supportEmail)}" style="color:${EMAIL_COLORS.bronze};text-decoration:underline;">${escapeHtml(brand.supportEmail)}</a></p>`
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
      .nk-container { width: 100% !important; max-width: 100% !important; }
      .nk-outer-pad { padding: 12px 8px !important; }
      .nk-card-pad { padding: 24px 16px !important; }
      .nk-header-pad { padding: 18px 16px !important; }
      .nk-footer-pad { padding: 22px 16px !important; }
      .nk-header-pill { display: none !important; }
      .nk-h1 { font-size: 24px !important; line-height: 30px !important; }
      .nk-otp-cell { width: 38px !important; height: 46px !important; font-size: 22px !important; line-height: 44px !important; border-radius: 10px !important; }
      .nk-otp-gap { width: 5px !important; }
      .nk-cta-btn { display: block !important; width: auto !important; padding: 13px 26px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:${EMAIL_COLORS.warmAlabaster};font-family:${EMAIL_FONTS.body};color:${EMAIL_COLORS.textPrimary};">
  <!-- Hidden preview preheader text -->
  <div style="display:none;font-size:1px;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;mso-hide:all;">
    ${safePreheader}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  </div>

  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;background-color:${EMAIL_COLORS.warmAlabaster};border-collapse:collapse;">
    <tr>
      <td align="center" class="nk-outer-pad" style="padding:32px 16px;">
        <!--[if (gte mso 9)|(IE)]>
        <table role="presentation" align="center" border="0" cellspacing="0" cellpadding="0" width="600">
        <tr>
        <td align="center" valign="top" width="600">
        <![endif]-->
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" class="nk-container" style="max-width:600px;width:100%;margin:0 auto;border-collapse:separate;border-spacing:0;background-color:${EMAIL_COLORS.cardBackground};border-radius:18px;border:1px solid ${EMAIL_COLORS.divider};overflow:hidden;">

          <!-- Deep Eucalyptus Branded Header -->
          <tr>
            <td class="nk-header-pad" style="background-color:${EMAIL_COLORS.deepEucalyptus};padding:26px 36px;border-radius:18px 18px 0 0;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;border-collapse:collapse;">
                <tr>
                  <td align="left" valign="middle" width="48" style="width:48px;padding:0;">
                    ${renderBrandLogo(logoUrl)}
                  </td>
                  <td align="left" valign="middle" style="padding:0 0 0 4px;">
                    <div style="font-family:${EMAIL_FONTS.heading};font-size:21px;font-weight:700;line-height:24px;letter-spacing:-0.2px;color:${EMAIL_COLORS.warmAlabaster};">
                      ${EMAIL_BRAND.name}
                    </div>
                    <div style="margin:2px 0 0;font-family:${EMAIL_FONTS.body};font-size:10px;font-weight:600;line-height:14px;letter-spacing:1.4px;text-transform:uppercase;color:${EMAIL_COLORS.bronze};">
                      ${EMAIL_BRAND.headerTagline}
                    </div>
                  </td>
                  <td align="right" valign="middle" class="nk-header-pill" style="padding:0;">
                    <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:${EMAIL_COLORS.deepEucalyptusDark};border:1px solid rgba(220,160,112,0.35);font-family:${EMAIL_FONTS.body};font-size:10px;font-weight:600;letter-spacing:0.6px;color:${EMAIL_COLORS.footerText};white-space:nowrap;">
                      Austin, TX
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Subtle Editorial Abstract Accent Band -->
          <tr>
            <td style="padding:0;background-color:${accentColor};height:4px;font-size:0;line-height:0;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;border-collapse:collapse;">
                <tr>
                  <td width="64%" style="width:64%;height:4px;background-color:${accentColor};font-size:0;line-height:0;">&nbsp;</td>
                  <td width="22%" style="width:22%;height:4px;background-color:${EMAIL_COLORS.bronze};font-size:0;line-height:0;">&nbsp;</td>
                  <td width="14%" style="width:14%;height:4px;background-color:${EMAIL_COLORS.luminousSage};font-size:0;line-height:0;">&nbsp;</td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Content Area -->
          <tr>
            <td class="nk-card-pad" style="padding:36px 40px 34px;background-color:${EMAIL_COLORS.cardBackground};">
              ${options.contentHtml}
            </td>
          </tr>

          <!-- Deep Eucalyptus Branded Footer -->
          <tr>
            <td class="nk-footer-pad" style="background-color:${EMAIL_COLORS.deepEucalyptus};padding:28px 36px;border-radius:0 0 18px 18px;text-align:center;">
              <div style="font-family:${EMAIL_FONTS.heading};font-size:16px;font-weight:700;line-height:22px;color:${EMAIL_COLORS.warmAlabaster};">
                ${EMAIL_BRAND.name}
              </div>
              <div style="margin:3px 0 16px;font-family:${EMAIL_FONTS.body};font-size:11px;font-weight:600;letter-spacing:1.2px;text-transform:uppercase;color:${EMAIL_COLORS.bronze};">
                ${EMAIL_BRAND.footerTagline}
              </div>
              ${renderSocialLinks(brand.socialLinks)}
              ${supportLine}
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;margin:18px 0 0;border-collapse:collapse;">
                <tr>
                  <td style="border-top:1px solid rgba(178,197,191,0.22);padding:14px 0 0;text-align:center;">
                    <p style="margin:0;font-family:${EMAIL_FONTS.body};font-size:11px;line-height:17px;color:${EMAIL_COLORS.footerMuted};">
                      ${EMAIL_BRAND.location} &nbsp;&bull;&nbsp; ${EMAIL_BRAND.headerTagline}
                    </p>
                    <p style="margin:4px 0 0;font-family:${EMAIL_FONTS.body};font-size:11px;line-height:16px;color:${EMAIL_COLORS.footerMuted};">
                      &copy; ${copyrightYear} ${EMAIL_BRAND.name}. All rights reserved.
                    </p>
                  </td>
                </tr>
              </table>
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
 * Shared plain-text footer matching the visual email footer for clients that render text/plain.
 */
export function buildPlainTextFooter(brand?: EmailBrandOptions): string {
  const lines = [
    '',
    `${EMAIL_BRAND.signOffGreeting}`,
    `${EMAIL_BRAND.signOffTeam}`,
    `${EMAIL_BRAND.footerTagline}`,
    '',
    '---',
    `${EMAIL_BRAND.name} · ${EMAIL_BRAND.headerTaglineText}`,
    EMAIL_BRAND.location,
  ];
  if (brand?.supportEmail) {
    lines.push(`Support: ${brand.supportEmail}`);
  }
  return lines.join('\n');
}
