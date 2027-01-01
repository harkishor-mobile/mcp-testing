import {
  buildPremiumBookingConfirmationEmail,
  buildPremiumEmailVerificationOtpEmail,
  buildPremiumPasswordRecoveryOtpEmail,
  buildPremiumPasswordResetSuccessEmail,
  buildPremiumPaymentFailedEmail,
  buildPremiumPaymentSuccessEmail,
  buildPremiumWelcomeEmail,
  EMAIL_COLORS,
  sanitizeActionUrl,
  sanitizeHttpsUrl,
  type RenderedPremiumEmail,
} from '../../src/modules/notifications/templates';

describe('Premium NearKart Email Template System (NK-21)', () => {
  const allTemplates = (): RenderedPremiumEmail[] => [
    buildPremiumEmailVerificationOtpEmail({
      recipientName: 'Alex',
      otp: '004291',
    }),
    buildPremiumPasswordRecoveryOtpEmail({
      recipientName: 'Alex',
      otp: '083417',
    }),
    buildPremiumPasswordResetSuccessEmail({
      recipientName: 'Alex',
      loginUrl: 'https://nearkart.example/login',
      completedAtLabel: 'Jan 12, 2027 · 2:18 PM CST',
    }),
    buildPremiumWelcomeEmail({
      recipientName: 'Alex',
      exploreUrl: 'https://nearkart.example/search',
    }),
    buildPremiumBookingConfirmationEmail({
      recipientName: 'Alex',
      bookingNumber: 'NK-2027-900001',
      serviceName: 'Classic Gel Manicure',
      businessName: 'Studio Oak',
      businessLocation: '100 Congress Ave, Austin, TX 78701',
      appointmentDateTime: 'Mon, Feb 1, 2027 · 10:00 AM CST',
      durationLabel: '45 minutes',
      totalPaidFormatted: '$55.00 USD',
      bookingDetailsUrl: 'https://nearkart.example/dashboard/bookings/NK-2027-900001',
    }),
    buildPremiumPaymentSuccessEmail({
      recipientName: 'Alex',
      amountPaidFormatted: '$55.00 USD',
      transactionId: 'ch_test_abc123',
      paymentDate: 'Jan 12, 2027 · 2:24 PM CST',
      orderDetailsUrl: 'https://nearkart.example/dashboard/bookings/NK-2027-900001',
    }),
    buildPremiumPaymentFailedEmail({
      recipientName: 'Alex',
      retryUrl: 'https://nearkart.example/book/studio-oak',
      supportEmail: 'support@nearkart.example',
      bookingNumber: 'NK-2027-900001',
      failureSummary: 'Insufficient funds',
    }),
  ];

  it('renders all 7 templates with shared NearKart branding, tokens, table layout, and plain text', () => {
    const rendered = allTemplates();
    expect(rendered).toHaveLength(7);

    for (const email of rendered) {
      // Brand colors & layout
      expect(email.html).toContain(EMAIL_COLORS.deepEucalyptus);
      expect(email.html).toContain(EMAIL_COLORS.warmAlabaster);
      expect(email.html).toContain('role="presentation"');
      // Required common layout strings
      expect(email.html).toContain('NearKart');
      expect(email.html).toContain('Shop &bull; Book &bull; Discover');
      expect(email.html).toContain('Best regards,');
      expect(email.html).toContain('The NearKart Team');
      expect(email.html).toContain('Shop Closer. Live Better.');
      expect(email.html).toContain('Greater Austin, TX');
      // Email safety: no JS, no inline SVG, no clipboard APIs, no double-escaped HTML entities
      expect(email.html).not.toMatch(/<script\b/i);
      expect(email.html).not.toMatch(/<svg\b/i);
      expect(email.html).not.toMatch(/navigator\.clipboard|onclick=/i);
      expect(email.html).not.toMatch(/&amp;#\d+;/);
      // Plain-text fallback
      expect(email.text.length).toBeGreaterThan(80);
      expect(email.text).toContain('Best regards,');
      expect(email.text).toContain('The NearKart Team');
      expect(email.text).toContain('Shop Closer. Live Better.');
      expect(email.text).toContain('Greater Austin, TX');
      // No invented social profile URLs
      expect(email.html).not.toMatch(/instagram\.com|facebook\.com|twitter\.com|x\.com/i);
    }
  });

  it('preserves leading zeros and renders 6 separate selectable OTP boxes', () => {
    const verify = buildPremiumEmailVerificationOtpEmail({
      recipientName: 'Alex',
      otp: '004291',
    });
    expect(verify.html).toContain('Verify Your Email Address');
    expect(verify.html).toContain('15 minutes');
    expect(verify.html).toContain('004291');
    expect(verify.html).toContain('user-select:all');
    expect((verify.html.match(/class="nk-otp-cell"/g) ?? [])).toHaveLength(6);
    expect(verify.text).toContain('004291');

    const recovery = buildPremiumPasswordRecoveryOtpEmail({
      recipientName: 'Alex',
      otp: '000007',
    });
    expect(recovery.html).toContain('000007');
    expect((recovery.html.match(/class="nk-otp-cell"/g) ?? [])).toHaveLength(6);
    expect(recovery.text).toContain('000007');
  });

  it('rejects malformed OTP values', () => {
    expect(() =>
      buildPremiumEmailVerificationOtpEmail({ recipientName: 'Alex', otp: '12345' }),
    ).toThrow(/6-digit/);
    expect(() =>
      buildPremiumPasswordRecoveryOtpEmail({ recipientName: 'Alex', otp: '12ab56' }),
    ).toThrow(/6-digit/);
  });

  it('ensures Template B (Password Recovery OTP) NEVER includes a reset link, URL, or token', () => {
    const recovery = buildPremiumPasswordRecoveryOtpEmail({
      recipientName: 'Alex',
      otp: '083417',
    });
    expect(recovery.html).toContain('Reset Your Password');
    expect(recovery.html).not.toMatch(/<a\s+href=/i);
    expect(recovery.html).not.toMatch(/reset-password|token=/i);
    expect(recovery.text).not.toMatch(/https?:\/\//i);
    expect(recovery.text).not.toMatch(/reset-password|token=/i);
  });

  it('escapes HTML in all dynamic fields to prevent injection', () => {
    const email = buildPremiumBookingConfirmationEmail({
      recipientName: '<script>alert(1)</script>',
      bookingNumber: 'NK-2027-1',
      serviceName: 'Spa & Glow "Deluxe"',
      businessName: "O'Connor Wellness",
      businessLocation: '<b>Austin</b>',
      appointmentDateTime: 'Fri 3:30 PM',
      bookingDetailsUrl: 'https://nearkart.example/dashboard/bookings/1',
    });
    expect(email.html).not.toContain('<script>alert(1)</script>');
    expect(email.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(email.html).toContain('Spa &amp; Glow &quot;Deluxe&quot;');
    expect(email.html).toContain('O&#39;Connor Wellness');
    expect(email.html).toContain('&lt;b&gt;Austin&lt;/b&gt;');
  });

  it('enforces HTTPS-only image assets and rejects unsafe URLs', () => {
    expect(sanitizeHttpsUrl('https://res.cloudinary.com/demo/image/upload/sample.jpg')).toBe(
      'https://res.cloudinary.com/demo/image/upload/sample.jpg',
    );
    expect(sanitizeHttpsUrl('http://insecure.example/a.png')).toBeNull();
    expect(sanitizeHttpsUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeHttpsUrl('data:image/png;base64,AAAA')).toBeNull();
    expect(sanitizeActionUrl('javascript:alert(1)')).toBeNull();

    const withUnsafeImage = buildPremiumBookingConfirmationEmail({
      recipientName: 'Alex',
      bookingNumber: 'NK-1',
      serviceName: 'Massage',
      businessName: 'Calm Studio',
      businessLocation: 'Austin, TX',
      appointmentDateTime: 'Sat 1:00 PM',
      bookingDetailsUrl: 'https://nearkart.example/b/1',
      serviceImageUrl: 'http://insecure.example/bad.png',
    });
    expect(withUnsafeImage.html).not.toContain('<img');
    expect(withUnsafeImage.html).toContain('Reserved Appointment');

    const withHttpsImage = buildPremiumBookingConfirmationEmail({
      recipientName: 'Alex',
      bookingNumber: 'NK-1',
      serviceName: 'Massage',
      businessName: 'Calm Studio',
      businessLocation: 'Austin, TX',
      appointmentDateTime: 'Sat 1:00 PM',
      bookingDetailsUrl: 'https://nearkart.example/b/1',
      serviceImageUrl: 'https://res.cloudinary.com/demo/image/upload/massage.jpg',
      serviceImageAlt: 'Relaxing massage room',
    });
    expect(withHttpsImage.html).toContain(
      '<img src="https://res.cloudinary.com/demo/image/upload/massage.jpg" alt="Relaxing massage room"',
    );
  });

  it('renders configured social links only when valid HTTPS URLs are provided', () => {
    const email = buildPremiumWelcomeEmail(
      { recipientName: 'Alex', exploreUrl: 'https://nearkart.example/search' },
      {
        socialLinks: [
          { label: 'Instagram', monogram: 'IG', url: 'https://instagram.com/nearkart' },
          { label: 'Unsafe', monogram: 'XX', url: 'javascript:alert(1)' },
        ],
      },
    );
    expect(email.html).toContain('href="https://instagram.com/nearkart"');
    expect(email.html).not.toContain('javascript:alert(1)');
  });
});
