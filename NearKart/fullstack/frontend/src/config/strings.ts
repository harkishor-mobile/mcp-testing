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
    forgotText: "Enter your account email and we'll send a link to choose a new password.",
    forgotSubmit: 'Send Reset Link',
    forgotBack: 'Back to sign in',
    forgotSentTitle: 'Check your email',
    forgotSentText:
      'If an account uses that address, a reset link is on its way. It works once and expires in 1 hour. Check your spam folder too.',

    resetTitle: 'Choose a new password',
    resetNewLink: 'Request a new link',
    resetInvalidTitle: 'This link is not valid',
    resetInvalidText: 'Open the link from your email again, or request a new one.',
    resetDoneTitle: 'Password updated',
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
} as const;
