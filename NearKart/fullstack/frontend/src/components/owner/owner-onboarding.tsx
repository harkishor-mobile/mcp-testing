'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { LoadError } from '@/components/dashboard/load-error';
import { AddressFields, type AddressValue } from '@/components/owner/address-fields';
import { CategoryPicker } from '@/components/owner/category-picker';
import { isMissingBusinessError } from '@/components/owner/owner-load-error';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { strings } from '@/config/strings';
import { useAuth } from '@/contexts/auth-context';
import { useOwnerBusiness } from '@/hooks/use-owner-business';
import { ApiClientError } from '@/lib/api-client';
import { ownerApi } from '@/lib/api/dashboard';
import { routes } from '@/lib/routes';

interface OwnerOnboardingProps {
  /** When embedded inside `/owner/business`, stay on the page after creating the studio. */
  redirectOnCreate?: boolean;
  /** Skip the redundant lookup when the parent already confirmed the studio returns 404. */
  assumeMissing?: boolean;
}

export function OwnerOnboarding({
  redirectOnCreate = true,
  assumeMissing = false,
}: OwnerOnboardingProps = {}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { refreshUser } = useAuth();

  const existingQuery = useOwnerBusiness({ enabled: !assumeMissing });

  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [selectedCategoryIds, setSelectedCategoryIds] = React.useState<string[]>([]);
  const [phone, setPhone] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [address, setAddress] = React.useState<AddressValue>({
    addressLine1: '',
    addressLine2: '',
    city: strings.owner.defaultCity,
    state: strings.owner.defaultState,
    postalCode: '',
  });
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (redirectOnCreate && existingQuery.data) {
      router.replace(routes.owner.home);
    }
  }, [existingQuery.data, redirectOnCreate, router]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (selectedCategoryIds.length === 0) {
      setError(strings.owner.categoriesRequired);
      return;
    }
    setSubmitting(true);
    try {
      await ownerApi.createBusiness({
        name: name.trim(),
        description: description.trim(),
        categoryIds: selectedCategoryIds,
        phone: phone.trim(),
        email: email.trim(),
        addressLine1: address.addressLine1.trim(),
        addressLine2: address.addressLine2.trim() || undefined,
        city: address.city.trim(),
        state: address.state.trim(),
        postalCode: address.postalCode.trim(),
        country: 'US',
      });
      await queryClient.invalidateQueries({ queryKey: ['owner-business'] });
      await refreshUser();
      toast.success(strings.owner.businessSaved);
      if (redirectOnCreate) {
        router.push(routes.owner.home);
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    } finally {
      setSubmitting(false);
    }
  };

  // A 404 is the expected answer here: it means the studio still has to be created.
  if (!assumeMissing) {
    if (existingQuery.isPending || existingQuery.data) {
      return <Skeleton className="h-96 w-full rounded-2xl" aria-busy="true" />;
    }
    if (!isMissingBusinessError(existingQuery.error)) {
      return (
        <LoadError
          title={strings.owner.businessLoadErrorTitle}
          error={existingQuery.error}
          onRetry={() => void existingQuery.refetch()}
        />
      );
    }
  }

  return (
    <Card className="p-6 sm:p-8">
      <h2 className="font-display text-2xl font-semibold text-foreground">
        {strings.owner.onboardingTitle}
      </h2>
      <p className="mt-1 text-sm text-secondary">{strings.owner.onboardingSubtitle}</p>

      {error ? (
        <Alert variant="error" className="mt-4">
          {error}
        </Alert>
      ) : null}

      <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="onb-name">{strings.owner.businessNameLabel}</Label>
          <Input id="onb-name" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={150} required />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="onb-desc">{strings.owner.descriptionLabel}</Label>
          <textarea
            id="onb-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            minLength={10}
            maxLength={2000}
            required
            className="w-full rounded-xl border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          />
        </div>
        <CategoryPicker selectedIds={selectedCategoryIds} onChange={setSelectedCategoryIds} />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="onb-phone">{strings.owner.businessPhoneLabel}</Label>
          <Input id="onb-phone" value={phone} type="tel" onChange={(e) => setPhone(e.target.value)} placeholder={strings.owner.phonePlaceholder} minLength={10} maxLength={30} required />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="onb-email">{strings.owner.businessEmailLabel}</Label>
          <Input id="onb-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <AddressFields
          idPrefix="onb"
          value={address}
          onChange={(patch) => setAddress((prev) => ({ ...prev, ...patch }))}
        />
        <div className="pt-2 sm:col-span-2">
          <Button type="submit" size="lg" isLoading={submitting}>
            {strings.owner.createBusinessSubmit}
          </Button>
        </div>
      </form>
    </Card>
  );
}
