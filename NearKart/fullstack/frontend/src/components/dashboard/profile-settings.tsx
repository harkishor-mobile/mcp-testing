'use client';

import { Trash2, Upload } from 'lucide-react';
import Image from 'next/image';
import * as React from 'react';
import { toast } from 'sonner';
import { ChangePasswordForm } from '@/components/auth/change-password-form';
import { PushPreferencesCard } from '@/components/notifications/push-preferences-card';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { strings } from '@/config/strings';
import { useAuth } from '@/contexts/auth-context';
import { ApiClientError } from '@/lib/api-client';
import { usersApi } from '@/lib/api/users';
import { validateImageFile } from '@/lib/dashboard-helpers';
import { validateName } from '@/lib/validation';

export function ProfileSettings() {
  const { user, refreshUser, logoutAll } = useAuth();
  const [firstNameDraft, setFirstNameDraft] = React.useState<string | null>(null);
  const [lastNameDraft, setLastNameDraft] = React.useState<string | null>(null);
  const [phoneDraft, setPhoneDraft] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [removingAvatar, setRemovingAvatar] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [logoutAllOpen, setLogoutAllOpen] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const firstName = firstNameDraft ?? user?.firstName ?? '';
  const lastName = lastNameDraft ?? user?.lastName ?? '';
  const phone = phoneDraft ?? user?.phone ?? '';
  const setFirstName = setFirstNameDraft;
  const setLastName = setLastNameDraft;
  const setPhone = setPhoneDraft;

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const nameError =
      validateName(firstName, strings.validation.firstNameRequired) ??
      validateName(lastName, strings.validation.lastNameRequired);
    if (nameError) {
      setError(nameError);
      return;
    }
    setSaving(true);
    try {
      await usersApi.updateMyProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim() || null,
      });
      await refreshUser();
      setFirstNameDraft(null);
      setLastNameDraft(null);
      setPhoneDraft(null);
      toast.success(strings.dashboard.profileSaved);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const validation = validateImageFile(file);
    if (validation === 'invalid_type') {
      setError(strings.uploads.invalidType);
      return;
    }
    if (validation === 'too_large') {
      setError(strings.uploads.tooLarge);
      return;
    }
    setError(null);
    setUploading(true);
    try {
      await usersApi.uploadMyAvatar(file);
      await refreshUser();
      toast.success(strings.dashboard.avatarUpdated);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setError(null);
    setRemovingAvatar(true);
    try {
      await usersApi.deleteMyAvatar();
      await refreshUser();
      toast.success(strings.dashboard.avatarRemoved);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    } finally {
      setRemovingAvatar(false);
    }
  };

  const initials = user
    ? `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase()
    : '';

  return (
    <div className="flex flex-col gap-6">
      <Card className="p-6">
        <h2 className="font-display text-2xl font-semibold text-foreground">
          {strings.dashboard.profileHeading}
        </h2>
        <p className="mt-1 text-sm text-secondary">{strings.dashboard.profileSubtext}</p>

        {error ? (
          <Alert variant="error" className="mt-4">
            {error}
          </Alert>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center gap-4 border-b border-border pb-6">
          <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-soft text-lg font-semibold text-brand">
            {user?.avatarUrl ? (
              <Image
                src={user.avatarUrl}
                alt={strings.dashboard.avatarLabel}
                fill
                sizes="64px"
                className="object-cover"
              />
            ) : (
              initials
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                tabIndex={-1}
                aria-label={strings.dashboard.uploadAvatar}
                onChange={(e) => void handleAvatarChange(e)}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                isLoading={uploading}
                onClick={() => fileRef.current?.click()}
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                {uploading ? strings.uploads.uploading : strings.dashboard.uploadAvatar}
              </Button>
              {user?.avatarUrl ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-danger hover:text-danger"
                  isLoading={removingAvatar}
                  onClick={() => void handleRemoveAvatar()}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  {strings.uploads.remove}
                </Button>
              ) : null}
            </div>
            <p className="text-xs text-muted">{strings.uploads.hint}</p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSave(e)} className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="prof-first">{strings.auth.registerFirstName}</Label>
            <Input
              id="prof-first"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              maxLength={100}
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="prof-last">{strings.auth.registerLastName}</Label>
            <Input
              id="prof-last"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              maxLength={100}
              required
            />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="prof-email">{strings.common.email}</Label>
            <Input id="prof-email" value={user?.email ?? ''} disabled />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="prof-phone">{strings.dashboard.phoneLabel}</Label>
            <Input
              id="prof-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              maxLength={30}
              placeholder={strings.dashboard.phonePlaceholder}
            />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" isLoading={saving}>
              {strings.dashboard.saveProfile}
            </Button>
          </div>
        </form>
      </Card>

      <PushPreferencesCard />

      <Card className="p-6">
        <h2 className="font-display text-xl font-semibold text-foreground">
          {strings.account.title}
        </h2>
        <p className="mt-1 text-sm text-secondary">{strings.account.text}</p>
        <div className="mt-5 max-w-lg">
          <ChangePasswordForm />
        </div>
        <div className="mt-6 border-t border-border pt-5">
          <Button
            type="button"
            variant="outline"
            className="text-danger hover:text-danger"
            onClick={() => setLogoutAllOpen(true)}
          >
            {strings.nav.signOutAll}
          </Button>
        </div>
      </Card>

      <ConfirmDialog
        open={logoutAllOpen}
        onOpenChange={setLogoutAllOpen}
        title={strings.nav.signOutAllTitle}
        description={strings.nav.signOutAllDescription}
        confirmLabel={strings.nav.signOutAllConfirm}
        destructive
        onConfirm={async () => {
          await logoutAll();
        }}
      />
    </div>
  );
}
