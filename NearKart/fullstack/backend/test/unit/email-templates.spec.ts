import * as notificationTemplates from '../../src/modules/notifications/notifications.templates';
import {
  buildPremiumBookingConfirmationEmail,
  buildPremiumEmailVerificationOtpEmail,
  buildPremiumPasswordRecoveryOtpEmail,
  buildPremiumPasswordResetSuccessEmail,
  buildPremiumPaymentFailedEmail,
  buildPremiumPaymentSuccessEmail,
  buildPremiumRefundProcessedEmail,
  buildPremiumWelcomeEmail,
  EMAIL_COLORS,
  EMAIL_LOGO_ATTACHMENT,
  sanitizeActionUrl,
  sanitizeHttpsUrl,
  type RenderedPremiumEmail,
} from '../../src/modules/notifications/templates';

describe('NearKart Minimal Email Template System (NK-21 UX Refactor)', () => {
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
      currency: 'USD',
      paymentStatusLabel: 'Paid',
      paymentDate: 'Jan 12, 2027 · 2:24 PM CST',
      transactionReference: 'pi_test_abc123',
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
      bookingNumber: 'NK-2027-900001',
      amountAttemptedFormatted: '$55.00 USD',
    }),
    buildPremiumRefundProcessedEmail({
      recipientName: 'Alex',
      bookingNumber: 'NK-2027-900001',
      businessName: 'Studio Oak',
      serviceName: 'Classic Gel Manicure',
      appointmentDateTime: 'Mon, Feb 1, 2027 · 10:00 AM CST',
      refundAmountFormatted: '$55.00 USD',
      currency: 'USD',
      refundStatusLabel: 'Refunded',
      refundReference: 're_test_12345',
      reasonLabel: 'Customer cancellation',
      bookingDetailsUrl: 'https://nearkart.example/dashboard/bookings/NK-2027-900001',
    }),
  ];

  it('renders all 8 templates cleanly with NearKart tokens, single tagline, table layout, and plain text', () => {
    const rendered = allTemplates();
    expect(rendered).toHaveLength(8);

    for (const email of rendered) {
      expect(email.html).toContain(EMAIL_COLORS.deepEucalyptus);
      expect(email.html).toContain(EMAIL_COLORS.warmAlabaster);
      expect(email.html).toContain('role="presentation"');
      expect(email.html).toContain('NearKart');
      expect(email.html).toContain('Best regards,');
      expect(email.html).toContain('The NearKart Team');
      expect(email.html).toContain('Greater Austin, TX');
      // Tagline appears exactly once in HTML and plain text
      expect(email.html.match(/Shop Closer\. Live Better\./g) ?? []).toHaveLength(1);
      expect(email.text.match(/Shop Closer\. Live Better\./g) ?? []).toHaveLength(1);
      // Email safety & zero fake controls
      expect(email.html).not.toMatch(/<script\b/i);
      expect(email.html).not.toMatch(/<svg\b/i);
      expect(email.html).not.toMatch(/navigator\.clipboard|onclick=/i);
      expect(email.html).not.toMatch(/&amp;#\d+;/);
      expect(email.html).not.toContain('Tap or select to copy');
      expect(email.html).not.toContain('Full code:');
      // No invented social links or fake social placeholder pills
      expect(email.html).not.toMatch(/instagram\.com|facebook\.com|twitter\.com|x\.com/i);
      expect(email.html).not.toMatch(/title="Instagram"/i);
      // Plain-text fallback
      expect(email.text.length).toBeGreaterThan(80);
      expect(email.text).toContain('The NearKart Team');
      expect(email.text).toContain('Greater Austin, TX');
    }
  });

  it('displays OTP ONCE as plain selectable text preserving leading zeros (no digit boxes)', () => {
    const verify = buildPremiumEmailVerificationOtpEmail({
      recipientName: 'Alex',
      otp: '004291',
    });
    expect(verify.html).toContain('Verify Your Email Address');
    expect(verify.html).toContain('15 minutes');
    expect(verify.html).toContain('Single-use code');
    expect(verify.html).not.toContain('nk-otp-cell');
    expect(verify.html.match(/004291/g) ?? []).toHaveLength(1);
    expect(verify.text.match(/004291/g) ?? []).toHaveLength(1);

    const recovery = buildPremiumPasswordRecoveryOtpEmail({
      recipientName: 'Alex',
      otp: '000007',
    });
    expect(recovery.html).not.toContain('nk-otp-cell');
    expect(recovery.html.match(/000007/g) ?? []).toHaveLength(1);
    expect(recovery.text.match(/000007/g) ?? []).toHaveLength(1);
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

  it('matches updated copy and removes duplicate fields across Welcome, Reset Success, Booking, and Payment templates', () => {
    const welcome = buildPremiumWelcomeEmail({
      recipientName: 'Alex',
      exploreUrl: 'https://nearkart.example/search',
    });
    expect(welcome.html).toContain('Welcome to NearKart!');
    expect(welcome.html).toContain('Explore NearKart');
    expect(welcome.html).not.toContain('What You Can Do Next');

    const resetSuccess = buildPremiumPasswordResetSuccessEmail({
      recipientName: 'Alex',
      loginUrl: 'https://nearkart.example/login',
    });
    expect(resetSuccess.html).toContain('Your password has been updated.');
    expect(resetSuccess.html).toContain('Go to Login');

    const booking = buildPremiumBookingConfirmationEmail({
      recipientName: 'Alex',
      bookingNumber: 'NK-2027-9',
      serviceName: 'Botanical Facial',
      businessName: 'Calm Spa',
      businessLocation: 'Austin, TX',
      appointmentDateTime: 'Fri 2:00 PM CST',
      totalPaidFormatted: '$80.00 USD',
      currency: 'USD',
      paymentStatusLabel: 'Paid',
      paymentDate: 'Jan 12, 2027 · 2:24 PM CST',
      transactionReference: 'pi_test_consolidated_1',
      bookingDetailsUrl: 'https://nearkart.example/bookings/NK-2027-9',
    });
    expect(booking.eventType).toBe('BOOKING_CONFIRMED_CUSTOMER');
    expect(booking.html).toContain('View Booking');
    expect(booking.html).toContain('USD');
    expect(booking.html).toContain('Paid');
    expect(booking.html).toContain('pi_test_consolidated_1');
    expect(booking.text).toContain('Transaction Ref: pi_test_consolidated_1');
    expect(booking.text).toContain('Payment Status: Paid');
    const bookingBody = booking.html.slice(booking.html.indexOf('<!-- Body -->'));
    expect(bookingBody.match(/Botanical Facial/g) ?? []).toHaveLength(1);
    expect(bookingBody.match(/Calm Spa/g) ?? []).toHaveLength(1);

    const refund = buildPremiumRefundProcessedEmail({
      recipientName: '<script>x</script>',
      bookingNumber: 'NK-2027-9',
      businessName: '<b>Calm Spa</b>',
      serviceName: 'Botanical Facial',
      appointmentDateTime: 'Fri 2:00 PM CST',
      refundAmountFormatted: '$80.00 USD',
      currency: 'USD',
      refundStatusLabel: 'Refunded',
      refundReference: 're_test_safe_1',
      reasonLabel: 'Customer cancellation',
      bookingDetailsUrl: 'https://nearkart.example/bookings/NK-2027-9',
    });
    expect(refund.eventType).toBe('REFUND_PROCESSED');
    expect(refund.html).toContain('Your Refund Has Been Processed');
    expect(refund.html).toContain('re_test_safe_1');
    expect(refund.html).not.toContain('<script>x</script>');
    expect(refund.html).toContain('&lt;b&gt;Calm Spa&lt;/b&gt;');
    expect(refund.text).toContain('Refund Ref: re_test_safe_1');

    const payOk = buildPremiumPaymentSuccessEmail({
      recipientName: 'Alex',
      amountPaidFormatted: '$80.00 USD',
      transactionId: 'ch_test_999',
      paymentDate: 'Jan 12, 2027',
      orderDetailsUrl: 'https://nearkart.example/bookings/NK-2027-9',
    });
    expect(payOk.html).toContain('View Payment Details');
    expect(payOk.html.match(/\$80\.00 USD/g) ?? []).toHaveLength(1);

    const payFailNoRetry = buildPremiumPaymentFailedEmail({
      recipientName: 'Alex',
    });
    expect(payFailNoRetry.html).toContain('Payment could not be completed.');
    expect(payFailNoRetry.html).not.toContain('Try Again');

    const payFailWithRetry = buildPremiumPaymentFailedEmail({
      recipientName: 'Alex',
      retryUrl: 'https://nearkart.example/retry',
    });
    expect(payFailWithRetry.html).toContain('Try Again');
  });

  it('escapes HTML in dynamic fields and enforces HTTPS-only image assets', () => {
    expect(sanitizeHttpsUrl('https://res.cloudinary.com/demo/image/upload/sample.jpg')).toBe(
      'https://res.cloudinary.com/demo/image/upload/sample.jpg',
    );
    expect(sanitizeHttpsUrl('http://insecure.example/a.png')).toBeNull();
    expect(sanitizeHttpsUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeActionUrl('javascript:alert(1)')).toBeNull();

    const escaped = buildPremiumBookingConfirmationEmail({
      recipientName: '<script>alert(1)</script>',
      bookingNumber: 'NK-1',
      serviceName: 'Spa & Glow "Deluxe"',
      businessName: "O'Connor Wellness",
      businessLocation: '<b>Austin</b>',
      appointmentDateTime: 'Sat 1:00 PM',
      bookingDetailsUrl: 'https://nearkart.example/b/1',
      serviceImageUrl: 'http://insecure.example/bad.png',
    });
    expect(escaped.html).not.toContain('<script>alert(1)</script>');
    expect(escaped.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(escaped.html).toContain('Spa &amp; Glow &quot;Deluxe&quot;');
    expect(escaped.html).toContain('O&#39;Connor Wellness');
    expect(escaped.html).not.toContain('insecure.example');
  });

  it('shows the attached logo and a Help Center link, never a support address, in every template', () => {
    const brand = { helpUrl: 'https://nearkart.example/help' };
    const ctx = {
      recipientName: 'Alex',
      businessName: 'Studio Oak',
      serviceName: 'Manicure',
      bookingNumber: 'NK-1',
      appointmentLocalTime: 'Mon 10:00 AM',
      totalFormatted: '$55.00',
    };
    const emails = [
      notificationTemplates.buildEmailVerificationOtpEmail('Alex', '004291', brand),
      notificationTemplates.buildPasswordRecoveryOtpEmail('Alex', '004291', brand),
      notificationTemplates.buildPasswordResetSuccessEmail('Alex', 'https://nearkart.example/login', undefined, brand),
      notificationTemplates.buildWelcomeEmail('Alex', 'https://nearkart.example/search', brand),
      notificationTemplates.buildBookingConfirmedCustomerEmail(ctx, brand),
      notificationTemplates.buildBookingConfirmedOwnerEmail(ctx, brand),
      notificationTemplates.buildBookingCancelledCustomerEmail(ctx, brand),
      notificationTemplates.buildBookingCancelledOwnerEmail(ctx, brand),
      notificationTemplates.buildPaymentFailedEmail(ctx, brand),
      notificationTemplates.buildBookingExpiredEmail(ctx, brand),
      notificationTemplates.buildLatePaymentRefundEmail(ctx, brand),
      notificationTemplates.buildRefundProcessedEmail(ctx, brand),
      buildPremiumPaymentSuccessEmail(
        {
          recipientName: 'Alex',
          amountPaidFormatted: '$55.00',
          transactionId: 'ch_1',
          paymentDate: 'Jan 12, 2027',
          orderDetailsUrl: 'https://nearkart.example/b/1',
        },
        brand,
      ),
    ];
    for (const email of emails) {
      expect(email.html.match(/<img src="cid:nearkart-logo" alt="NearKart logo"/g)).toHaveLength(1);
      expect(email.html).toMatch(/Need help\? <a href="https:\/\/nearkart\.example\/help"/);
      expect(email.text).toContain('Need help? https://nearkart.example/help');
      expect(`${email.html}${email.text}`).not.toMatch(/mailto:|[\w.+-]+@[\w-]+\.[a-z]/i);
    }
    expect(EMAIL_LOGO_ATTACHMENT.cid).toBe('nearkart-logo');
    expect(EMAIL_LOGO_ATTACHMENT.content.subarray(1, 4).toString()).toBe('PNG');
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
