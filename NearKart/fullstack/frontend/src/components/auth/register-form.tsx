'use client';

import { CalendarHeart, Store } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AuthCard, authLinkClass } from '@/components/auth/auth-card';
import { FormField } from '@/components/forms/form-field';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { siteConfig } from '@/config/site';
import { strings } from '@/config/strings';
import { useAuth } from '@/contexts/auth-context';
import { useForm } from '@/hooks/use-form';
import { withNext } from '@/lib/post-auth-path';
import { routes } from '@/lib/routes';
import {
  validateEmail,
  validateName,
  validateNewPassword,
  validateOptionalPhone,
} from '@/lib/validation';

const roles = [
  { value: 'CUSTOMER', title: strings.auth.registerCustomerTitle, text: strings.auth.registerCustomerText, icon: CalendarHeart },
  { value: 'BUSINESS_OWNER', title: strings.auth.registerOwnerTitle, text: strings.auth.registerOwnerText, icon: Store },
] as const;

export function RegisterForm() {
  const { register } = useAuth();
  const searchParams = useSearchParams();
  const next = searchParams.get('next');
  const form = useForm({
    initialValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      password: '',
      role: searchParams.get('role') === 'business' ? 'BUSINESS_OWNER' : 'CUSTOMER',
    },
    validate: ({ firstName, lastName, email, phone, password }) => ({
      firstName: validateName(firstName, strings.validation.firstNameRequired),
      lastName: validateName(lastName, strings.validation.lastNameRequired),
      email: validateEmail(email),
      phone: validateOptionalPhone(phone),
      password: validateNewPassword(password),
    }),
    // GuestOnlyRoute navigates away once the session exists.
    onSubmit: async ({ firstName, lastName, email, phone, password, role }) => {
      const trimmedPhone = phone.trim();
      await register({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        ...(trimmedPhone ? { phone: trimmedPhone } : {}),
        password,
        role: role === 'BUSINESS_OWNER' ? 'BUSINESS_OWNER' : 'CUSTOMER',
      });
    },
  });

  return (
    <AuthCard
      title={strings.auth.registerTitle}
      footer={
        <>
          {strings.auth.registerHaveAccount}{' '}
          <Link href={withNext(routes.auth.login, next)} className={authLinkClass}>
            {strings.auth.registerSignIn}
          </Link>
        </>
      }
    >
      <form method="post" noValidate onSubmit={form.handleSubmit} className="flex flex-col gap-5">
        {form.formError ? <Alert variant="error">{form.formError}</Alert> : null}
        {!siteConfig.emailDeliveryEnabled ? (
          <Alert variant="info">{strings.auth.verificationDeferredText}</Alert>
        ) : null}
        <fieldset>
          <legend className="text-sm font-medium text-foreground">{strings.auth.registerRoleLabel}</legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {roles.map(({ value, title, text, icon: Icon }) => (
              <label
                key={value}
                className="flex cursor-pointer gap-3 rounded-xl border border-border-strong p-3.5 transition-colors hover:bg-surface-muted has-checked:border-brand has-checked:bg-brand-soft has-focus-visible:ring-2 has-focus-visible:ring-brand"
              >
                <input
                  type="radio"
                  name="role"
                  value={value}
                  checked={form.values.role === value}
                  onChange={() => form.setValue('role', value)}
                  className="sr-only"
                />
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
                <span>
                  <span className="block text-sm font-semibold text-foreground">{title}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-secondary">{text}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField label={strings.auth.registerFirstName} autoComplete="given-name" {...form.field('firstName')} />
          <FormField label={strings.auth.registerLastName} autoComplete="family-name" {...form.field('lastName')} />
        </div>
        <FormField label={strings.common.email} type="email" autoComplete="email" {...form.field('email')} />
        <FormField
          label={strings.dashboard.phoneLabel}
          type="tel"
          autoComplete="tel"
          maxLength={30}
          placeholder={strings.dashboard.phonePlaceholder}
          {...form.field('phone')}
        />
        <FormField
          label={strings.common.password}
          type="password"
          autoComplete="new-password"
          hint={strings.common.passwordHint}
          {...form.field('password')}
        />
        <Button type="submit" size="lg" isLoading={form.submitting}>
          {strings.auth.registerSubmit}
        </Button>
      </form>
    </AuthCard>
  );
}
