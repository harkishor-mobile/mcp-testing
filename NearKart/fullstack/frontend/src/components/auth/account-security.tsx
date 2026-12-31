import { ChangePasswordForm } from '@/components/auth/change-password-form';
import { Card } from '@/components/ui/card';
import { strings } from '@/config/strings';

/** Shared by the customer and owner profile pages. Profile editing arrives with NK-14. */
export function AccountSecurity() {
  return (
    <section className="nk-animate-fade-up mx-auto w-full max-w-xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
        {strings.account.title}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-secondary">
        {strings.account.text}
      </p>
      <Card className="mt-6 p-6 sm:p-8">
        <h2 className="mb-5 text-lg font-semibold text-foreground">{strings.account.changePassword}</h2>
        <ChangePasswordForm />
      </Card>
    </section>
  );
}
