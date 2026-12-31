'use client';

import { toast } from 'sonner';
import { FormField } from '@/components/forms/form-field';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { strings } from '@/config/strings';
import { useForm } from '@/hooks/use-form';
import { authApi } from '@/lib/api/auth';
import { validateMatch, validateNewPassword } from '@/lib/validation';

export function ChangePasswordForm() {
  const form = useForm({
    initialValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
    validate: ({ currentPassword, newPassword, confirmPassword }) => ({
      currentPassword: currentPassword ? undefined : strings.validation.currentPasswordRequired,
      newPassword: validateNewPassword(newPassword),
      confirmPassword: validateMatch(confirmPassword, newPassword),
    }),
    onSubmit: async ({ currentPassword, newPassword }) => {
      const result = await authApi.changePassword({ currentPassword, newPassword });
      form.reset();
      toast.success(
        result.accessToken
          ? strings.account.passwordUpdated
          : strings.account.passwordUpdatedSignIn,
      );
    },
  });

  return (
    <form method="post" noValidate onSubmit={form.handleSubmit} className="flex flex-col gap-5">
      {form.formError ? <Alert variant="error">{form.formError}</Alert> : null}
      <FormField
        label={strings.account.currentPassword}
        type="password"
        autoComplete="current-password"
        {...form.field('currentPassword')}
      />
      <FormField
        label={strings.common.newPassword}
        type="password"
        autoComplete="new-password"
        hint={strings.common.passwordHint}
        {...form.field('newPassword')}
      />
      <FormField
        label={strings.common.confirmNewPassword}
        type="password"
        autoComplete="new-password"
        {...form.field('confirmPassword')}
      />
      <Button type="submit" className="self-start" isLoading={form.submitting}>
        {strings.common.updatePassword}
      </Button>
    </form>
  );
}
