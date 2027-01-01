import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  buildPremiumBookingConfirmationEmail,
  buildPremiumEmailVerificationOtpEmail,
  buildPremiumPasswordRecoveryOtpEmail,
  buildPremiumPasswordResetSuccessEmail,
  buildPremiumPaymentFailedEmail,
  buildPremiumPaymentSuccessEmail,
  buildPremiumRefundProcessedEmail,
  buildPremiumWelcomeEmail,
  EMAIL_LOGO_ATTACHMENT,
  type RenderedPremiumEmail,
} from '../src/modules/notifications/templates';
import { EMAIL_COLORS } from '../src/modules/notifications/templates/email.tokens';

interface PreviewEntry {
  slug: string;
  code: string;
  label: string;
  group: 'Authentication' | 'Booking & Payment';
  note?: string;
  rendered: RenderedPremiumEmail;
}

const PREVIEW_BRAND = {
  helpUrl: 'https://nearkart.example/help',
  appUrl: 'https://nearkart.example',
  copyrightYear: 2027,
};

// Realistic Greater Austin sample data used ONLY for design preview generation.
// Production templates receive all dynamic data as typed parameters.
const previews: PreviewEntry[] = [
  {
    slug: '01-email-verification-otp',
    code: 'A',
    label: 'Email Verification OTP',
    group: 'Authentication',
    note: 'Single OTP display (004291) · No duplicate text · No fake copy instructions',
    rendered: buildPremiumEmailVerificationOtpEmail(
      {
        recipientName: 'Maya',
        otp: '004291',
        expiryMinutes: 15,
      },
      PREVIEW_BRAND,
    ),
  },
  {
    slug: '02-password-recovery-otp',
    code: 'B',
    label: 'Password Recovery OTP',
    group: 'Authentication',
    note: 'Template-only preview · NO reset link or token · Live backend reset-link flow unchanged',
    rendered: buildPremiumPasswordRecoveryOtpEmail(
      {
        recipientName: 'Maya',
        otp: '083417',
        expiryMinutes: 15,
      },
      PREVIEW_BRAND,
    ),
  },
  {
    slug: '03-password-reset-success',
    code: 'C',
    label: 'Password Reset Successful',
    group: 'Authentication',
    rendered: buildPremiumPasswordResetSuccessEmail(
      {
        recipientName: 'Maya',
        loginUrl: 'https://nearkart.example/login',
        completedAtLabel: 'Jan 12, 2027 · 2:18 PM CST',
      },
      PREVIEW_BRAND,
    ),
  },
  {
    slug: '04-welcome',
    code: 'D',
    label: 'Welcome Email',
    group: 'Authentication',
    rendered: buildPremiumWelcomeEmail(
      {
        recipientName: 'Maya',
        exploreUrl: 'https://nearkart.example/search',
      },
      PREVIEW_BRAND,
    ),
  },
  {
    slug: '05-booking-confirmation',
    code: 'E',
    label: 'Booking Confirmation & Receipt',
    group: 'Booking & Payment',
    note: 'Active NK-18 consolidated customer receipt email (single email on verified payment)',
    rendered: buildPremiumBookingConfirmationEmail(
      {
        recipientName: 'Maya',
        bookingNumber: 'NK-2027-000148',
        serviceName: 'Botanical Glow Facial',
        businessName: 'Sage & Cedar Spa',
        businessLocation: '1420 S Congress Ave, Austin, TX 78704',
        appointmentDateTime: 'Fri, Jan 22, 2027 · 3:30 PM CST',
        durationLabel: '60 minutes',
        totalPaidFormatted: '$95.00 USD',
        currency: 'USD',
        paymentStatusLabel: 'Paid',
        paymentDate: 'Jan 12, 2027 · 2:24 PM CST',
        transactionReference: 'pi_test_3QxNearKart00192A',
        bookingDetailsUrl: 'https://nearkart.example/dashboard/bookings/NK-2027-000148',
        serviceImageAlt: 'Botanical Glow Facial suite at Sage & Cedar Spa',
      },
      PREVIEW_BRAND,
    ),
  },
  {
    slug: '06-payment-success',
    code: 'F',
    label: 'Payment Successful (Legacy Preview)',
    group: 'Booking & Payment',
    note: 'Legacy design preview — NK-18 consolidates receipt fields into Template E (single customer email)',
    rendered: buildPremiumPaymentSuccessEmail(
      {
        recipientName: 'Maya',
        amountPaidFormatted: '$95.00 USD',
        transactionId: 'ch_test_3QxNearKart00192A',
        paymentDate: 'Jan 12, 2027 · 2:24 PM CST',
        paymentMethodLabel: 'Visa ending in 4242',
        bookingNumber: 'NK-2027-000148',
        serviceName: 'Botanical Glow Facial',
        businessName: 'Sage & Cedar Spa',
        orderDetailsUrl: 'https://nearkart.example/dashboard/bookings/NK-2027-000148',
      },
      PREVIEW_BRAND,
    ),
  },
  {
    slug: '07-payment-failed',
    code: 'G',
    label: 'Payment Failed',
    group: 'Booking & Payment',
    note: 'Reusable future template · NK-18 triggers NOT activated · No internal error details',
    rendered: buildPremiumPaymentFailedEmail(
      {
        recipientName: 'Maya',
        amountAttemptedFormatted: '$95.00 USD',
        bookingNumber: 'NK-2027-000148',
        serviceName: 'Botanical Glow Facial',
        businessName: 'Sage & Cedar Spa',
        retryUrl: 'https://nearkart.example/book/sage-and-cedar-spa',
      },
      PREVIEW_BRAND,
    ),
  },
  {
    slug: '08-refund-processed',
    code: 'H',
    label: 'Refund Processed',
    group: 'Booking & Payment',
    note: 'Active NK-18 email sent strictly after Stripe confirms refund status === succeeded',
    rendered: buildPremiumRefundProcessedEmail(
      {
        recipientName: 'Maya',
        bookingNumber: 'NK-2027-000148',
        businessName: 'Sage & Cedar Spa',
        serviceName: 'Botanical Glow Facial',
        appointmentDateTime: 'Fri, Jan 22, 2027 · 3:30 PM CST',
        refundAmountFormatted: '$95.00 USD',
        currency: 'USD',
        refundStatusLabel: 'Refunded',
        refundReference: 're_test_3QxNearKart00991B',
        reasonLabel: 'Customer cancellation',
        bookingDetailsUrl: 'https://nearkart.example/dashboard/bookings/NK-2027-000148',
      },
      PREVIEW_BRAND,
    ),
  },
];

function escapeAttr(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** Browsers cannot resolve the cid: attachment, so previews show the same image as a data URI. */
function withVisibleLogo(html: string): string {
  return html.replace(
    `cid:${EMAIL_LOGO_ATTACHMENT.cid}`,
    `data:image/png;base64,${EMAIL_LOGO_ATTACHMENT.content.toString('base64')}`,
  );
}

const outDir = resolve(__dirname, '../../../docs/email-previews');
mkdirSync(outDir, { recursive: true });

for (const entry of previews) {
  writeFileSync(join(outDir, `${entry.slug}.html`), withVisibleLogo(entry.rendered.html), 'utf8');
  writeFileSync(join(outDir, `${entry.slug}.txt`), entry.rendered.text, 'utf8');
}

const embeddedData = JSON.stringify(
  previews.map((entry) => ({
    slug: entry.slug,
    code: entry.code,
    label: entry.label,
    group: entry.group,
    note: entry.note ?? '',
    eventType: entry.rendered.eventType,
    subject: entry.rendered.subject,
    preheader: entry.rendered.preheader,
    htmlFile: `./${entry.slug}.html`,
    textFile: `./${entry.slug}.txt`,
    text: entry.rendered.text,
  })),
).replaceAll('<', '\\u003c');

const galleryHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>NearKart — Email Template Design Preview (7 Templates)</title>
  <style>
    :root {
      --emerald: ${EMAIL_COLORS.emeraldDeep};
      --emerald-active: ${EMAIL_COLORS.emerald};
      --canvas: ${EMAIL_COLORS.canvas};
      --orange-light: ${EMAIL_COLORS.orangeLight};
      --ink: ${EMAIL_COLORS.ink};
      --emerald-light: ${EMAIL_COLORS.emeraldLight};
      --border: ${EMAIL_COLORS.divider};
      --muted: ${EMAIL_COLORS.textMuted};
      --on-emerald-muted: ${EMAIL_COLORS.footerMuted};
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: var(--canvas);
      color: var(--ink);
      min-height: 100vh;
      display: grid;
      grid-template-columns: 300px 1fr;
    }
    aside {
      background: var(--emerald);
      color: var(--canvas);
      padding: 24px 18px;
      border-right: 1px solid rgba(255,255,255,0.08);
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .brand h1 {
      margin: 0;
      font-family: Fraunces, Georgia, serif;
      font-size: 22px;
      color: var(--canvas);
    }
    .brand p {
      margin: 4px 0 0;
      font-size: 11px;
      letter-spacing: 1.2px;
      text-transform: uppercase;
      color: var(--orange-light);
      font-weight: 600;
    }
    .group-title {
      font-size: 10px;
      letter-spacing: 1.3px;
      text-transform: uppercase;
      color: var(--on-emerald-muted);
      margin: 8px 8px 6px;
      font-weight: 700;
    }
    .nav-btn {
      width: 100%;
      text-align: left;
      background: transparent;
      border: 1px solid transparent;
      color: var(--canvas);
      padding: 10px 12px;
      border-radius: 10px;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 13px;
      font-weight: 500;
      margin-bottom: 4px;
      transition: background 140ms ease, border-color 140ms ease;
    }
    .nav-btn:hover { background: rgba(255,255,255,0.07); }
    .nav-btn.active {
      background: var(--emerald-active);
      border-color: var(--emerald-light);
      color: ${EMAIL_COLORS.cardBackground};
      font-weight: 600;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 22px;
      height: 22px;
      border-radius: 6px;
      background: rgba(243,179,134,0.18);
      color: var(--orange-light);
      font-size: 11px;
      font-weight: 700;
      flex-shrink: 0;
    }
    main {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    header.toolbar {
      background: ${EMAIL_COLORS.cardBackground};
      border-bottom: 1px solid var(--border);
      padding: 16px 24px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .meta h2 {
      margin: 0;
      font-family: Fraunces, Georgia, serif;
      font-size: 20px;
      color: var(--emerald);
    }
    .meta p {
      margin: 4px 0 0;
      font-size: 12px;
      color: var(--muted);
    }
    .controls {
      display: flex;
      gap: 6px;
      background: var(--canvas);
      padding: 4px;
      border-radius: 10px;
      border: 1px solid var(--border);
    }
    .mode-btn {
      border: 0;
      background: transparent;
      padding: 7px 12px;
      border-radius: 7px;
      font-size: 12px;
      font-weight: 600;
      color: var(--muted);
      cursor: pointer;
    }
    .mode-btn.active {
      background: var(--emerald);
      color: ${EMAIL_COLORS.cardBackground};
    }
    .note {
      margin: 14px 24px 0;
      padding: 10px 14px;
      border-radius: 10px;
      background: ${EMAIL_COLORS.softOrangeSurface};
      border: 1px solid ${EMAIL_COLORS.softOrangeBorder};
      font-size: 12px;
      color: var(--ink);
    }
    .stage {
      flex: 1;
      padding: 20px 24px 32px;
      display: flex;
      justify-content: center;
      align-items: flex-start;
      overflow: auto;
    }
    iframe#preview-frame {
      width: 680px;
      max-width: 100%;
      height: 920px;
      border: 1px solid var(--border);
      border-radius: 16px;
      background: var(--canvas);
      box-shadow: 0 10px 30px rgba(15,18,17,0.08);
      transition: width 180ms ease;
    }
    iframe#preview-frame.mobile {
      width: 390px;
    }
    pre#text-view {
      display: none;
      width: 680px;
      max-width: 100%;
      margin: 0;
      padding: 24px;
      background: ${EMAIL_COLORS.cardBackground};
      border: 1px solid var(--border);
      border-radius: 16px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 13px;
      line-height: 1.6;
      white-space: pre-wrap;
      color: var(--ink);
    }
    .raw-links {
      font-size: 11px;
      color: var(--on-emerald-muted);
      border-top: 1px solid rgba(178,197,191,0.22);
      padding-top: 12px;
      margin-top: auto;
    }
    .raw-links a { color: var(--orange-light); }
    @media (max-width: 900px) {
      body { grid-template-columns: 1fr; }
      aside { flex-direction: column; }
    }
  </style>
</head>
<body>
  <aside>
    <div class="brand">
      <h1>NearKart</h1>
      <p>Shop &bull; Book &bull; Discover</p>
    </div>
    <div id="nav-list"></div>
    <div class="raw-links">
      <strong>Preview Notice</strong><br />
      Sample Austin data is preview-only and never hardcoded in production templates.<br /><br />
      <a id="open-html" href="./01-email-verification-otp.html" target="_blank" rel="noopener">Open raw HTML</a> &middot;
      <a id="open-txt" href="./01-email-verification-otp.txt" target="_blank" rel="noopener">Open plain text</a>
    </div>
  </aside>
  <main>
    <header class="toolbar">
      <div class="meta">
        <h2 id="tpl-title">Email Verification OTP</h2>
        <p id="tpl-meta">Subject: ...</p>
      </div>
      <div class="controls">
        <button class="mode-btn active" data-mode="desktop" type="button">Desktop (600px)</button>
        <button class="mode-btn" data-mode="mobile" type="button">Mobile (390px)</button>
        <button class="mode-btn" data-mode="text" type="button">Plain Text</button>
      </div>
    </header>
    <div id="tpl-note" class="note" hidden></div>
    <div class="stage">
      <iframe id="preview-frame" title="${escapeAttr('NearKart email template preview')}" src="./01-email-verification-otp.html"></iframe>
      <pre id="text-view"></pre>
    </div>
  </main>
  <script>
    const TEMPLATES = ${embeddedData};
    let activeSlug = TEMPLATES[0].slug;
    let activeMode = 'desktop';

    const navList = document.getElementById('nav-list');
    const titleEl = document.getElementById('tpl-title');
    const metaEl = document.getElementById('tpl-meta');
    const noteEl = document.getElementById('tpl-note');
    const frame = document.getElementById('preview-frame');
    const textView = document.getElementById('text-view');
    const openHtml = document.getElementById('open-html');
    const openTxt = document.getElementById('open-txt');

    function renderNav() {
      const groups = ['Authentication', 'Booking & Payment'];
      navList.innerHTML = groups.map((group) => {
        const items = TEMPLATES.filter((t) => t.group === group);
        return '<div class="group-title">' + group + '</div>' +
          items.map((t) =>
            '<button type="button" class="nav-btn ' + (t.slug === activeSlug ? 'active' : '') + '" data-slug="' + t.slug + '">' +
              '<span class="badge">' + t.code + '</span>' +
              '<span>' + t.label + '</span>' +
            '</button>'
          ).join('');
      }).join('');
      navList.querySelectorAll('.nav-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeSlug = btn.getAttribute('data-slug');
          render();
        });
      });
    }

    function render() {
      const tpl = TEMPLATES.find((t) => t.slug === activeSlug) || TEMPLATES[0];
      titleEl.textContent = tpl.code + '. ' + tpl.label;
      metaEl.textContent = 'Event: ' + tpl.eventType + '  ·  Subject: ' + tpl.subject;
      if (tpl.note) {
        noteEl.textContent = tpl.note;
        noteEl.hidden = false;
      } else {
        noteEl.hidden = true;
      }
      openHtml.href = tpl.htmlFile;
      openTxt.href = tpl.textFile;
      if (activeMode === 'text') {
        frame.style.display = 'none';
        textView.style.display = 'block';
        textView.textContent = tpl.text;
      } else {
        textView.style.display = 'none';
        frame.style.display = 'block';
        frame.src = tpl.htmlFile;
        frame.classList.toggle('mobile', activeMode === 'mobile');
      }
      renderNav();
      document.querySelectorAll('.mode-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-mode') === activeMode);
      });
    }

    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeMode = btn.getAttribute('data-mode');
        render();
      });
    });

    render();
  </script>
</body>
</html>`;

writeFileSync(join(outDir, 'index.html'), galleryHtml, 'utf8');
process.stdout.write(`Generated ${previews.length} email template previews in ${outDir}\n`);
