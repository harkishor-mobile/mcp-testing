import { siteConfig } from '@/config/site';

/**
 * Every user-facing text in the frontend lives here. Edit wording in this file only.
 * Text that contains a changing value is a small function, e.g. `resendWait(30)`.
 */
export const strings = {
  common: {
    loading: 'Loading',
    soon: 'Soon',
    confirm: 'Confirm',
    cancel: 'Cancel',
    closeDialog: 'Close dialog',
    closePanel: 'Close panel',
    signIn: 'Sign In',
    email: 'Email',
    password: 'Password',
    newPassword: 'New password',
    confirmNewPassword: 'Confirm new password',
    passwordHint: 'At least 8 characters.',
    updatePassword: 'Update Password',
    showField: (label: string) => `Show ${label.toLowerCase()}`,
  },

  meta: {
    description:
      'Discover, compare, and book trusted beauty and wellness services across Greater Austin, Texas.',
    login: 'Sign In',
    register: 'Create Account',
    forgotPassword: 'Reset Password',
    resetPassword: 'Choose a New Password',
    verifyEmail: 'Verify Email',
    accountSecurity: 'Account Security',
    search: 'Explore Studios in Greater Austin',
    categories: 'Beauty & Wellness Categories',
    howItWorks: 'How NearKart Works',
    cancellationPolicy: 'Cancellation & Refund Policy',
    privacyPolicy: 'Privacy Policy',
    termsOfService: 'Terms of Service',
    businessNotFound: 'Studio Not Found',
    booking: 'Book Appointment',
    checkoutResult: 'Checkout Status',
  },

  nav: {
    primary: 'Primary navigation',
    mobile: 'Mobile navigation',
    openMenu: 'Open navigation menu',
    openAccountMenu: 'Open account menu',
    explore: 'Explore',
    categories: 'Categories',
    howItWorks: 'How It Works',
    join: 'Join NearKart',
    myBookings: 'My Bookings',
    ownerPortal: 'Owner Portal',
    dashboard: 'Dashboard',
    profile: 'Profile',
    signOut: 'Sign Out',
    signOutAll: 'Sign Out All Devices',
    signOutTitle: 'Sign out of NearKart?',
    signOutDescription:
      'Your current in-memory session will be revoked and cleared from this browser.',
    signOutAllTitle: 'Sign out of all devices?',
    signOutAllDescription:
      'Every active refresh session across all browsers and devices will be revoked immediately.',
    signOutAllConfirm: 'Sign Out All',
    sectionNavigation: (title: string) => `${title} navigation`,
    lightTheme: 'Switch to light theme',
    darkTheme: 'Switch to dark theme',
  },

  footer: {
    about: `${siteConfig.tagline}. Serving ${siteConfig.market} · ${siteConfig.currency} ($) · ${siteConfig.timezone}.`,
    marketplace: 'Marketplace',
    exploreStudios: 'Explore Studios',
    policies: 'Policies',
    cancellation: 'Cancellation Policy',
    privacy: 'Privacy Policy',
    terms: 'Terms of Service',
    copyright: (year: number) =>
      `© ${year} ${siteConfig.name}. Stripe TEST mode only during development.`,
  },

  home: {
    title: 'Discover, compare & book local beauty and wellness.',
    introBeforeTimezone:
      'Thoughtfully vetted salons, skincare studios, massage therapists, and wellness professionals across Austin — with clear scheduling in',
    introAfterTimezone: 'and upfront USD pricing.',
    exploreStudios: 'Explore Studios',
    listStudio: 'List Your Studio',
    curatedTitle: 'Curated in Greater Austin',
    curatedText: 'Verified beauty salons, spas, barbershops, and wellness studios near you.',
    comparisonTitle: 'Transparent Comparison',
    comparisonText:
      'Clear USD pricing, durations, cancellation windows, and real verified reviews.',
    checkoutTitle: 'Protected Checkout',
    checkoutText:
      'Backend-calculated totals and secure Stripe TEST-mode checkout during development.',
  },

  errorPages: {
    notFoundCode: '404',
    notFoundTitle: 'Page not found',
    notFoundText: 'The studio or page you are looking for may have moved or is no longer available.',
    backHome: 'Back to NearKart',
    errorTitle: 'Something went wrong',
    errorText: 'We hit an unexpected issue while loading this page. Please try again.',
    tryAgain: 'Try Again',
  },

  guard: {
    checking: 'Checking authentication',
    redirecting: 'Redirecting',
    restrictedTitle: 'Access restricted',
    restrictedText: 'Your account role does not have permission to view this area.',
    goHome: 'Go Home',
    myBookings: 'My Bookings',
  },

  auth: {
    panelTitle: 'Time for yourself, booked in minutes.',
    panelLocal: `Local beauty and wellness studios in ${siteConfig.market}`,
    panelPricing: 'Clear prices, durations and cancellation rules before you book',
    panelCheckout: 'Secure checkout with totals confirmed up front',

    loginTitle: 'Welcome back',
    loginText: 'Sign in to manage your bookings or your studio.',
    loginNewHere: 'New to NearKart?',
    loginCreate: 'Create an account',
    loginForgot: 'Forgot password?',
    loginSessionNote: 'For your security, refreshing or closing this page signs you out.',

    registerTitle: 'Create your account',
    registerHaveAccount: 'Already have an account?',
    registerSignIn: 'Sign in',
    registerRoleLabel: 'I want to',
    registerCustomerTitle: 'Book services',
    registerCustomerText: 'Find and book local studios',
    registerOwnerTitle: 'List my studio',
    registerOwnerText: 'Offer services and take bookings',
    registerFirstName: 'First name',
    registerLastName: 'Last name',
    registerSubmit: 'Create Account',

    forgotTitle: 'Reset your password',
    forgotText: "Enter your account email and we'll send a 6-digit recovery code.",
    forgotSubmit: 'Send Recovery Code',
    forgotBack: 'Back to sign in',
    forgotSentTitle: 'Enter your recovery code',
    forgotSentText: (email: string) =>
      `If an account uses ${email}, a 6-digit recovery code is on its way. It expires in 15 minutes and can only be used once.`,
    forgotOtpLabel: 'Recovery code',
    forgotOtpHint: 'Enter or paste the 6-digit code from your email.',
    forgotVerifySubmit: 'Verify Code',
    forgotResend: 'Resend recovery code',
    forgotResendWait: (seconds: number) => `Send another code in ${seconds}s`,
    forgotChangeEmail: 'Use a different email',
    forgotPasswordStepTitle: 'Choose a new password',
    forgotPasswordStepText: 'Your recovery code is verified. Set a strong new password below.',

    otpDigitAria: (index: number, total: number) => `Digit ${index} of ${total}`,
    otpCopy: 'Copy Code',
    otpCopied: 'Copied!',
    otpCopyFailed: 'Could not copy — please select and copy the digits manually.',
    otpPasteHint: 'Paste or type the 6-digit code. Leading zeros are preserved.',

    resetTitle: 'Choose a new password',
    resetNewLink: 'Start password recovery',
    resetInvalidTitle: 'Recovery code required',
    resetInvalidText:
      'Password recovery now uses a 6-digit one-time code. Request a recovery code to choose a new password.',
    resetDoneTitle: 'Password Reset Successful!',
    resetDoneText:
      'Your new password is ready. We signed you out on all devices to keep your account safe.',

    verifyTitle: 'Verify your email',
    verifySentTo: 'Enter the 6-digit code we emailed to',
    verifyExpiry: 'It expires after 15 minutes.',
    verifyGuestText:
      'Enter your email and the 6-digit code we sent you. It expires after 15 minutes.',
    verifyNeedCode: 'Need a new code?',
    verifySignInFirst: 'Sign in first',
    verifyCodeLabel: 'Verification code',
    verifySubmit: 'Verify Email',
    verifyResend: 'Resend code',
    verifyResendWait: (seconds: number) => `Send another code in ${seconds}s`,
    verifyDoneTitle: 'Email verified',
    verifyDoneText: 'Thank you. Your email address is confirmed.',
    verifyContinue: 'Continue',

    signedOut: 'Signed out successfully.',
    signedOutLocally: 'Signed out locally.',
    signedOutAll: 'Signed out of all devices.',
    codeSent: 'A new verification code has been sent to your email.',
    verificationDeferredTitle: 'Email verification temporarily unavailable',
    verificationDeferredText:
      'Email verification is temporarily unavailable. You can continue using the currently available features.',
    forgotDeferredTitle: 'Password recovery temporarily unavailable',
    forgotDeferredText:
      'Password recovery via email is temporarily unavailable. Please try again later.',
    verifyBackHome: 'Back to NearKart',
  },

  account: {
    title: 'Account security',
    text: 'Changing your password signs out your other devices.',
    changePassword: 'Change password',
    currentPassword: 'Current password',
    passwordUpdated: 'Password updated. Your other devices were signed out.',
    passwordUpdatedSignIn: 'Password updated. Please sign in again.',
  },

  emailBanner: {
    beforeEmail: 'Please verify your email address (',
    afterEmail: ') to protect your account.',
    deferredBeforeEmail: 'Your email (',
    deferredAfterEmail:
      ') is not verified yet. Email verification is temporarily unavailable. You can continue using the currently available features.',
    enterCode: 'Enter code',
    resend: 'Resend code',
    resendFailed: 'Could not resend verification code right now.',
    dismiss: 'Dismiss email verification reminder',
  },

  validation: {
    emailRequired: 'Enter your email address.',
    emailInvalid: 'Enter a valid email address, like name@example.com.',
    passwordRequired: 'Enter your password.',
    currentPasswordRequired: 'Enter your current password.',
    passwordTooShort: 'Use at least 8 characters.',
    passwordTooLong: 'Use 128 characters or fewer.',
    passwordMismatch: 'The passwords do not match.',
    firstNameRequired: 'Enter your first name.',
    lastNameRequired: 'Enter your last name.',
    nameTooLong: 'Use 100 characters or fewer.',
    otpInvalid: 'Enter the 6-digit code.',
  },

  errors: {
    generic: 'Something went wrong. Please try again.',
    tooManyAttempts: 'Too many attempts. Please wait a minute and try again.',
    invalidResponse: 'Received an invalid response from the server.',
    requestFailed: 'Request failed. Please try again.',
    network: 'Unable to reach the NearKart server. Please check your connection and try again.',
    sessionExpired: 'Your session has expired. Please sign in again.',
    authProviderMissing: 'useAuth must be used inside an AuthProvider.',
  },

  discovery: {
    // Landing page sections
    quickSearchPlaceholder: 'Hair, facial, massage, nails...',
    quickLocationPlaceholder: 'Austin area or address',
    quickSearchAction: 'Search',
    browseCategoriesTitle: 'Explore by category',
    browseCategoriesSubtitle:
      'From balayage to deep-tissue recovery, compare trusted Greater Austin studios.',
    viewAllCategories: 'View all categories',
    categoriesLoadError: 'Could not load categories right now.',
    categoriesEmptyTitle: 'No categories available yet',
    categoriesEmptyText: 'Categories will appear here once published.',
    stepsTitle: 'Booking made effortless',
    stepsSubtitle: 'Three simple steps from discovery to confirmed appointment.',
    step1Title: 'Discover & compare',
    step1Text: 'Filter verified Austin studios by service, rating, price, and distance in miles.',
    step2Title: 'Pick your exact slot',
    step2Text: 'Review real-time availability in America/Chicago time and upfront cancellation rules.',
    step3Title: 'Book with confidence',
    step3Text: 'Pay securely through Stripe checkout with server-calculated USD pricing and no surprise fees.',
    ownerCtaBadge: 'For Austin Studios',
    ownerCtaTitle: 'Grow your beauty or wellness business on NearKart',
    ownerCtaText:
      'Showcase your services, set your own scheduling and cancellation rules, and accept prepaid bookings.',
    ownerCtaAction: 'List Your Studio',

    // Categories page
    categoriesHeroTitle: 'Beauty & wellness categories',
    categoriesHeroText:
      'Browse curated service specialties across the Greater Austin metro area.',
    exploreCategory: (name: string) => `Explore ${name}`,

    // Search page
    searchTitle: 'Explore studios in Greater Austin',
    searchSubtitle: 'Compare services, ratings, distance in miles, and upfront USD pricing.',
    keywordLabel: 'Search services or studios',
    keywordPlaceholder: 'Studio, service, or neighborhood',
    locationLabel: 'Location',
    locationPlaceholder: 'Austin address (3+ chars)',
    locationHint: 'Type at least 3 characters to see Greater Austin suggestions.',
    locationLoading: 'Searching Austin addresses...',
    locationNoResults: 'No matching Greater Austin addresses found.',
    locationError: 'Unable to search Austin addresses right now.',
    locationClear: 'Clear location',
    filtersTitle: 'Filters',
    filtersButton: (count: number) => (count > 0 ? `Filters (${count})` : 'Filters'),
    filterCategory: 'Category',
    allCategories: 'All categories',
    filterRadius: 'Distance radius',
    radiusOption: (miles: number) => `Within ${miles} mi`,
    radiusNeedsLocation: 'Select a location above to filter by distance in miles.',
    filterPriceRange: 'Price range (USD)',
    minPriceLabel: 'Min price ($)',
    maxPriceLabel: 'Max price ($)',
    minPricePlaceholder: '0',
    maxPricePlaceholder: '300',
    filterMinRating: 'Minimum rating',
    anyRating: 'Any rating',
    ratingOption: (rating: number) => `${rating}+ stars`,
    sortLabel: 'Sort by',
    sortRelevance: 'Best match',
    sortDistance: 'Closest first',
    sortRating: 'Highest rated',
    sortPrice: 'Lowest price',
    sortName: 'Name (A–Z)',
    sortNewest: 'Newest',
    applyFilters: 'Apply Filters',
    clearFilters: 'Clear all filters',
    removeFilter: (label: string) => `Remove filter: ${label}`,
    chipQuery: (q: string) => `Search: "${q}"`,
    chipLocation: (label: string) => `Near: ${label}`,
    chipRadius: (miles: number) => `Within ${miles} mi`,
    chipMinPrice: (amount: string) => `Min $${amount}`,
    chipMaxPrice: (amount: string) => `Max $${amount}`,
    chipMinRating: (rating: number) => `${rating}+ stars`,
    resultsCount: (total: number) =>
      total === 1 ? '1 studio found' : `${total} studios found`,
    resultsUpdating: 'Updating results...',
    emptySearchTitle: 'No matching studios found',
    emptySearchText:
      'Try widening your distance radius, clearing a filter, or searching another service across Greater Austin.',
    errorSearchTitle: 'Unable to load studios',
    errorSearchText:
      'We could not reach the discovery service right now. Please try again.',
    verified: 'Verified',
    noRatingYet: 'New',
    reviewCount: (count: number) => (count === 1 ? '1 review' : `${count} reviews`),
    startingFrom: (price: string) => `From ${price}`,
    viewProfile: 'View Studio',
    previousPage: 'Previous',
    nextPage: 'Next',
    pageIndicator: (page: number, totalPages: number) => `Page ${page} of ${totalPages}`,
  },

  business: {
    backToSearch: 'Back to results',
    loadingProfile: 'Loading studio profile...',
    notFoundTitle: 'Studio not found',
    notFoundText:
      'This studio may be paused, awaiting review, or no longer available on NearKart.',
    errorTitle: 'Unable to load studio',
    errorText: 'We hit an issue loading this studio profile. Please try again.',
    verifiedBadge: 'Verified Studio',
    servicesHeading: 'Services',
    servicesEmpty: 'No active services are currently listed for this studio.',
    bookCta: 'Book',
    bookOwnListingDisabled: 'Your studio',
    ownListingNote: 'You cannot book your own business (owner accounts may book other studios).',
    hoursHeading: 'Opening hours',
    hoursTimezoneNote: (tz: string) => `All times shown in ${tz}`,
    closed: 'Closed',
    todayBadge: 'Today',
    dayNames: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as readonly string[],
    contactHeading: 'Location & contact',
    cancellationHeading: 'Cancellation policy',
    cancellationSummary: (hours: number) =>
      `Free full refund if cancelled at least ${hours} hours before your appointment start time.`,
    cancellationLateRule: (hours: number) =>
      `Cancellations within ${hours} hours of start time are non-refundable. No customer cancellations after the appointment begins.`,
    cancellationOwnerRule:
      'If the studio cancels before completion, you always receive a 100% refund.',
    cancellationLink: 'Read full policy',
    schedulingHeading: 'Booking details',
    schedulingLead: (minutes: number) =>
      minutes === 0 ? 'No minimum lead time' : `Book at least ${minutes} min ahead`,
    schedulingWindow: (days: number) => `Up to ${days} days in advance`,
    galleryHeading: 'Photos',
    openPhoto: (index: number, total: number) => `Open photo ${index} of ${total}`,
    photoCounter: (index: number, total: number) => `Photo ${index} of ${total}`,
    prevPhoto: 'Previous photo',
    nextPhoto: 'Next photo',
    noPhotos: 'Studio photos coming soon.',
    reviewsHeading: 'Customer reviews',
    reviewsEmptyTitle: 'No reviews yet',
    reviewsEmptyText: 'Verified reviews appear here after customers complete a booking.',
    reviewsErrorTitle: 'Could not load reviews',
    reviewsSearchPlaceholder: 'Search reviews...',
    reviewsSortLabel: 'Sort reviews',
    reviewsSortNewest: 'Newest',
    reviewsSortHighest: 'Highest rated',
    reviewsSortLowest: 'Lowest rated',
    reviewsAllRatings: 'All ratings',
    reviewsMinRating: (stars: number) => `${stars}+ stars`,
    reviewAuthor: (firstName: string, lastInitial: string) => {
      const normalized = lastInitial.trim().replace(/\.+$/, '');
      return normalized ? `${firstName} ${normalized}.` : firstName;
    },
    reviewRatingAria: (rating: number) => `Rated ${rating} out of 5 stars`,
    startingAtLabel: 'Services from',
    selectServiceCta: 'Choose a service',
  },

  booking: {
    backToStudio: 'Back to studio',
    testModeBadge: 'Stripe TEST mode',
    pageTitle: (studioName: string) => `Book at ${studioName}`,
    pageSubtitle:
      'Choose a service, pick an open time in America/Chicago, and complete checkout securely.',
    ownBusinessTitle: 'Self-booking disabled',
    ownBusinessBlocked:
      'You cannot book your own business. Owner accounts may still book other studios on NearKart.',
    stepService: '1. Select a service',
    stepDateTime: '2. Choose date & time',
    stepNotes: '3. Notes for the studio (optional)',
    notesPlaceholder: 'Allergies, preferences, or arrival notes (up to 500 characters)...',
    pickDateLabel: 'Pick date',
    advanceWindowHint: (days: number, tz: string) =>
      `Book up to ${days} days ahead · Times shown in ${tz}.`,
    selectServiceFirst: 'Select a service above to load available time slots.',
    loadingSlots: 'Loading available time slots...',
    slotsAvailableAnnouncement: (count: number, dateLabel: string) =>
      count === 1
        ? `1 time slot available for ${dateLabel}.`
        : `${count} time slots available for ${dateLabel}.`,
    noSlotsTitle: 'No open slots on this date',
    noSlotsText:
      'The studio may be closed or fully booked. Please select another day.',
    slotsErrorTitle: 'Could not load time slots',
    slotsErrorText: 'Unable to fetch availability right now. Please try again.',
    summaryHeading: 'Booking summary',
    noSlotSelectedYet: 'Select a date and time slot to continue.',
    subtotalLabel: 'Subtotal',
    platformFeeLabel: 'Platform fee',
    taxLabel: 'Sales tax',
    taxPendingValue: 'Pending validation',
    estimatedTotalLabel: 'Total (USD)',
    serverPricingNote:
      'No tipping in MVP. Final USD totals are calculated exclusively by our server before payment; tax treatment requires professional validation before live payments.',
    freeCancelBefore: (cutoff: string) => `Free 100% refund before ${cutoff}.`,
    proceedToPayment: 'Proceed to Payment',
    creatingCheckout: 'Creating checkout...',
    signInToBook: 'Sign in to continue',
    stripeTestNotice:
      'You will be redirected to Stripe TEST Checkout. Real cards are never charged during development.',
    invalidCheckoutUrl:
      'Payment provider returned an invalid checkout URL. Please try again.',
    checkoutInProgressError:
      'Your checkout session is still being created. Please wait a moment and try again.',
    slotTakenError:
      'That time slot was just reserved or is no longer available. Please choose another slot.',
  },

  checkoutResult: {
    badgeVerifying: 'Verifying',
    badgeConfirmed: 'Confirmed',
    badgePending: 'Still processing',
    badgeRefund: 'Automatic refund',
    badgeCancelled: 'Cancelled',
    badgeExpired: 'Expired',
    badgeFailed: 'Payment failed',
    badgeVerifyRequired: 'Sign-in required',
    badgeCancelledReturn: 'Checkout exited',
    verifyingTitle: 'Verifying your payment...',
    verifyingText:
      'We are waiting for Stripe webhook confirmation from our server. Please do not treat a redirect page alone as payment confirmation.',
    confirmedTitle: 'Booking confirmed!',
    confirmedText:
      'Your payment has been verified by our server and your appointment slot is reserved.',
    processingTitle: 'Payment still processing',
    processingText:
      'We have not received final payment confirmation yet. If you exited Stripe Checkout early, you can resume payment while your temporary hold remains active.',
    refundTitle: 'Automatic full refund initiated',
    refundText:
      'Your payment completed after the temporary hold expired or the booking was cancelled. Per NearKart policy, we did not confirm the expired slot and initiated an automatic 100% refund.',
    cancelledTitle: 'Booking cancelled',
    cancelledText: 'This booking has been cancelled and is no longer active.',
    expiredTitle: 'Booking hold expired',
    expiredText:
      'The temporary slot hold expired before payment was confirmed. Please pick a new time slot.',
    failedTitle: 'Payment could not be completed',
    failedText:
      'No confirmed charge succeeded for this booking. You can select another slot to try again.',
    missingTitle: 'Booking reference missing',
    missingText:
      'This checkout result link is missing a valid booking ID. Explore studios to start a new booking.',
    signInRequiredTitle: 'Sign in to verify your booking',
    signInRequiredText:
      'For your security, NearKart clears in-memory sessions when redirecting off-site. Sign in again so we can verify your real payment status directly from our server.',
    signInCancelledText:
      'You returned from checkout without confirmation. Sign in to check your booking status or resume payment while your hold is active.',
    signInToVerify: 'Sign in to verify',
    notFoundTitle: 'Booking unavailable',
    notFoundText:
      'We could not find this booking under your account. Make sure you are signed in with the account that created it.',
    loadErrorTitle: 'Unable to check booking status',
    loadErrorText:
      'We could not reach the NearKart server to verify your booking right now. Please try again.',
    bookingNumberLabel: 'Booking number',
    studioLabel: 'Studio',
    serviceLabel: 'Service',
    whenLabel: 'Appointment',
    totalLabel: 'Total (USD)',
    holdExpiresIn: (remaining: string) => `Temporary hold expires in ${remaining}`,
    resumePayment: 'Resume Payment',
    checkAgain: 'Check status again',
    bookAnotherSlot: 'Book another slot',
  },

  howItWorks: {
    badge: 'How NearKart Works',
    title: 'Beauty & wellness booking, made transparent',
    subtitle:
      'NearKart connects Greater Austin customers with verified local studios — with upfront USD pricing, clear cancellation rules, and protected checkout.',
    customerHeading: 'For customers',
    customerSteps: [
      {
        title: '1. Search & compare local studios',
        text: 'Filter by beauty or wellness specialty, rating, price range, and distance in miles around Greater Austin.',
      },
      {
        title: '2. Review services, hours & policy',
        text: 'Every studio profile shows exact durations, USD prices, America/Chicago hours, and its 12, 24, or 48-hour cancellation window.',
      },
      {
        title: '3. Reserve & pay securely',
        text: 'Choose a real-time open slot and complete prepaid checkout via Stripe (TEST mode during development). Totals are calculated exclusively on our server.',
      },
      {
        title: '4. Attend & leave a verified review',
        text: 'Only customers with a completed booking can submit a review, keeping ratings authentic and trustworthy.',
      },
    ],
    ownerHeading: 'For studio owners',
    ownerSteps: [
      {
        title: '1. Create your studio profile',
        text: 'One dedicated listing per owner account with geocoded Greater Austin address, photo gallery, and service catalog.',
      },
      {
        title: '2. Set your own rules',
        text: 'Configure weekly hours, blocked dates, 15/30/60-minute slot intervals, lead time, buffer time, advance window, and 12/24/48-hour cancellation policy.',
      },
      {
        title: '3. Manual review & launch',
        text: 'Once your readiness checklist is complete, submit for NearKart review before your studio goes live to Austin customers.',
      },
      {
        title: '4. Manage bookings — or book other studios',
        text: 'Track appointments from your Owner Portal, and use the same account to book other studios across NearKart.',
      },
    ],
    ctaExplore: 'Explore Studios',
    ctaListStudio: 'List Your Studio',
  },

  policies: {
    lastUpdated: 'Last updated: December 31, 2026',
    cancellation: {
      title: 'Cancellation & Refund Policy',
      intro:
        'Each NearKart studio selects a transparent cancellation preset (12, 24, or 48 hours, defaulting to 24 hours). The active preset is snapshotted onto your booking when reserved.',
      sections: [
        {
          heading: 'Customer cancellations',
          body: 'You may cancel a confirmed booking before its scheduled start time. Cancelling at or before the studio’s cutoff window (12, 24, or 48 hours before startAt) qualifies for a 100% refund. Cancelling inside the cutoff window is non-refundable. Customer cancellations are not permitted once the appointment start time has passed.',
        },
        {
          heading: 'Studio cancellations',
          body: 'If a studio cancels your booking before completion for any reason, you automatically receive a 100% refund regardless of how close the appointment time is.',
        },
        {
          heading: 'Late payments after expiry or cancellation',
          body: 'If a payment completes after a temporary hold has already expired or a booking was cancelled, NearKart does not confirm the expired slot. An automatic full refund is initiated via Stripe and you are notified.',
        },
        {
          heading: 'No-shows & completion timing',
          body: 'Studios may mark a booking as a no-show starting 15 minutes after the scheduled start time, or completed at or after the scheduled end time. Unresolved bookings auto-complete 48 hours after end time.',
        },
        {
          heading: 'Important pre-production notice',
          body: 'Payments currently operate in Stripe TEST mode only. Final consumer-facing terms and Texas/Austin tax disclosures require professional legal and accounting review before live payments are enabled.',
        },
      ],
    },
    privacy: {
      title: 'Privacy Policy',
      intro:
        'NearKart respects your privacy and minimizes data exposure across every layer of our Greater Austin marketplace.',
      sections: [
        {
          heading: 'Account & booking data',
          body: 'We collect the name, email address, optional phone number, and booking details needed to operate your account and coordinate appointments with studios.',
        },
        {
          heading: 'Public review privacy',
          body: 'Public studio reviews display only your first name and last initial (for example, “Maya A.”). Your email address, phone number, and booking reference are never exposed publicly.',
        },
        {
          heading: 'Authentication token handling',
          body: 'NearKart Web uses short-lived Bearer access tokens and rotating refresh tokens held strictly in JavaScript memory — never stored in localStorage, sessionStorage, IndexedDB, or browser cookies. Refreshing or closing the page signs you out.',
        },
        {
          heading: 'Payments & third-party services',
          body: 'Payments are processed via Stripe Checkout; NearKart never stores card numbers. Address search is proxied through our backend using Geoapify so API keys remain server-side. Images are optimized via Cloudinary, and transactional notifications use Gmail SMTP via Nodemailer.',
        },
        {
          heading: 'Webhook & operational retention',
          body: 'Payment webhook payloads undergo scheduled PII redaction according to configured retention policy while preserving essential audit event IDs and processing metadata.',
        },
      ],
    },
    terms: {
      title: 'Terms of Service',
      intro:
        'By accessing NearKart, you agree to these MVP terms covering marketplace discovery, bookings, and studio participation in Greater Austin, Texas.',
      sections: [
        {
          heading: 'Marketplace role & payments',
          body: 'NearKart helps customers discover, compare, and book local beauty and wellness services. All totals are calculated server-side in integer USD cents. Tipping is not supported in MVP. Live payments remain disabled until required legal and accounting validation is complete.',
        },
        {
          heading: 'Booking rules & dual-role accounts',
          body: 'Business owners may create one studio listing per owner account and may book or review other active studios as customers, but may not book or review their own business.',
        },
        {
          heading: 'Studio approval & listing integrity',
          body: 'New studios remain in draft until manually reviewed and approved. Deactivating a studio’s last active service automatically pauses public visibility while honoring existing confirmed bookings.',
        },
        {
          heading: 'Acceptable use & security',
          body: 'Do not attempt unauthorized access, automated scraping, privilege escalation, or abuse of rate-limited endpoints. Accounts violating platform rules may be suspended.',
        },
      ],
    },
  },
} as const;
