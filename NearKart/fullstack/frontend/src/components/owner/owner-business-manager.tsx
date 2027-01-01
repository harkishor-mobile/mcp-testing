'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Star, Trash2, Upload } from 'lucide-react';
import Image from 'next/image';
import * as React from 'react';
import { toast } from 'sonner';
import { AddressFields, changedAddress } from '@/components/owner/address-fields';
import { CategoryPicker } from '@/components/owner/category-picker';
import { OwnerLoadError, isMissingBusinessError } from '@/components/owner/owner-load-error';
import { OwnerOnboarding } from '@/components/owner/owner-onboarding';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { strings } from '@/config/strings';
import { useOwnerBusiness } from '@/hooks/use-owner-business';
import { ApiClientError } from '@/lib/api-client';
import { ownerApi } from '@/lib/api/dashboard';
import {
  MAX_GALLERY_IMAGES,
  swapArrayItems,
  validateImageFile,
} from '@/lib/dashboard-helpers';

export function OwnerBusinessManager() {
  const queryClient = useQueryClient();
  const bizQuery = useOwnerBusiness();

  const [draft, setDraft] = React.useState<
    Partial<{
      name: string;
      description: string;
      phone: string;
      email: string;
      categoryIds: string[];
      addressLine1: string;
      addressLine2: string;
      city: string;
      state: string;
      postalCode: string;
      cancellationHours: '12' | '24' | '48';
      slotIntervalMinutes: '15' | '30' | '60';
      minLeadTimeMinutes: string;
      bufferMinutes: string;
      maxAdvanceDays: string;
    }>
  >({});
  const [altText, setAltText] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [reordering, setReordering] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [deleteTargetId, setDeleteTargetId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const bData = bizQuery.data;
  const name = draft.name ?? bData?.name ?? '';
  const description = draft.description ?? bData?.description ?? '';
  const phone = draft.phone ?? bData?.phone ?? '';
  const email = draft.email ?? bData?.email ?? '';
  const categoryIds = draft.categoryIds ?? bData?.categories.map((category) => category.id) ?? [];
  const address = {
    addressLine1: draft.addressLine1 ?? bData?.addressLine1 ?? '',
    addressLine2: draft.addressLine2 ?? bData?.addressLine2 ?? '',
    city: draft.city ?? bData?.city ?? '',
    state: draft.state ?? bData?.state ?? '',
    postalCode: draft.postalCode ?? bData?.postalCode ?? '',
  };
  const cancellationHours =
    draft.cancellationHours ?? (String(bData?.cancellationHours ?? 24) as '12' | '24' | '48');
  const slotIntervalMinutes =
    draft.slotIntervalMinutes ?? (String(bData?.slotIntervalMinutes ?? 15) as '15' | '30' | '60');
  const minLeadTimeMinutes = draft.minLeadTimeMinutes ?? String(bData?.minLeadTimeMinutes ?? 60);
  const bufferMinutes = draft.bufferMinutes ?? String(bData?.bufferMinutes ?? 0);
  const maxAdvanceDays = draft.maxAdvanceDays ?? String(bData?.maxAdvanceDays ?? 90);

  const setName = (v: string) => setDraft((prev) => ({ ...prev, name: v }));
  const setDescription = (v: string) => setDraft((prev) => ({ ...prev, description: v }));
  const setPhone = (v: string) => setDraft((prev) => ({ ...prev, phone: v }));
  const setEmail = (v: string) => setDraft((prev) => ({ ...prev, email: v }));
  const setCancellationHours = (v: '12' | '24' | '48') =>
    setDraft((prev) => ({ ...prev, cancellationHours: v }));
  const setSlotIntervalMinutes = (v: '15' | '30' | '60') =>
    setDraft((prev) => ({ ...prev, slotIntervalMinutes: v }));
  const setMinLeadTimeMinutes = (v: string) =>
    setDraft((prev) => ({ ...prev, minLeadTimeMinutes: v }));
  const setBufferMinutes = (v: string) => setDraft((prev) => ({ ...prev, bufferMinutes: v }));
  const setMaxAdvanceDays = (v: string) => setDraft((prev) => ({ ...prev, maxAdvanceDays: v }));

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!bData) return;
    setError(null);
    if (categoryIds.length === 0) {
      setError(strings.owner.categoriesRequired);
      return;
    }
    setSaving(true);
    try {
      await ownerApi.updateBusiness({
        ...changedAddress(address, bData),
        ...(draft.categoryIds ? { categoryIds } : {}),
        name: name.trim(),
        description: description.trim(),
        phone: phone.trim(),
        email: email.trim(),
        cancellationHours: Number(cancellationHours) as 12 | 24 | 48,
        slotIntervalMinutes: Number(slotIntervalMinutes) as 15 | 30 | 60,
        minLeadTimeMinutes: Number(minLeadTimeMinutes),
        bufferMinutes: Number(bufferMinutes),
        maxAdvanceDays: Number(maxAdvanceDays),
      });
      setDraft({});
      await queryClient.invalidateQueries({ queryKey: ['owner-business'] });
      toast.success(strings.owner.businessSaved);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    } finally {
      setSaving(false);
    }
  };

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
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
      await ownerApi.uploadGalleryImage(file, altText);
      setAltText('');
      await queryClient.invalidateQueries({ queryKey: ['owner-business'] });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    } finally {
      setUploading(false);
    }
  };

  const handleReorder = async (nextIds: string[], coverId: string) => {
    setError(null);
    setReordering(true);
    try {
      await ownerApi.reorderGalleryImages(nextIds, coverId);
      await queryClient.invalidateQueries({ queryKey: ['owner-business'] });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    } finally {
      setReordering(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTargetId) return;
    setError(null);
    try {
      await ownerApi.deleteGalleryImage(deleteTargetId);
      setDeleteTargetId(null);
      await queryClient.invalidateQueries({ queryKey: ['owner-business'] });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    }
  };

  if (bizQuery.isPending) {
    return <Skeleton className="h-96 w-full rounded-2xl" aria-busy="true" />;
  }

  if (bizQuery.isError) {
    if (isMissingBusinessError(bizQuery.error)) {
      return <OwnerOnboarding redirectOnCreate={false} assumeMissing />;
    }
    return (
      <OwnerLoadError
        title={strings.owner.businessLoadErrorTitle}
        error={bizQuery.error}
        onRetry={() => void bizQuery.refetch()}
      />
    );
  }

  const business = bizQuery.data;
  const images = business.images;
  const currentCoverId = images.find((img) => img.isCover)?.id ?? images[0]?.id ?? '';

  return (
    <div className="nk-animate-in flex flex-col gap-6">
      {error ? <Alert variant="error">{error}</Alert> : null}

      <Card className="p-6">
        <h2 className="font-display text-2xl font-semibold text-foreground">
          {strings.owner.navBusiness}
        </h2>
        <p className="mt-1 text-xs text-muted">{strings.owner.slugImmutableNote}</p>

        <form onSubmit={(e) => void handleSave(e)} className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="biz-name">{strings.owner.businessNameLabel}</Label>
            <Input id="biz-name" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={150} required />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="biz-desc">{strings.owner.descriptionLabel}</Label>
            <Textarea
              id="biz-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              minLength={10}
              maxLength={2000}
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="biz-phone">{strings.owner.businessPhoneLabel}</Label>
            <Input id="biz-phone" value={phone} type="tel" onChange={(e) => setPhone(e.target.value)} minLength={10} maxLength={30} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="biz-email">{strings.owner.businessEmailLabel}</Label>
            <Input id="biz-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>

          <CategoryPicker
            selectedIds={categoryIds}
            onChange={(next) => setDraft((prev) => ({ ...prev, categoryIds: next }))}
          />

          <div className="border-t border-border pt-4 sm:col-span-2">
            <h3 className="text-sm font-semibold text-foreground">{strings.owner.addressHeading}</h3>
            <p className="mt-1 text-xs text-muted">{strings.owner.addressHint}</p>
          </div>
          <AddressFields
            idPrefix="biz"
            value={address}
            onChange={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
          />

          <div className="border-t border-border pt-4 sm:col-span-2">
            <h3 className="text-sm font-semibold text-foreground">
              {strings.owner.policiesHeading}
            </h3>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>{strings.owner.cancellationPresetLabel}</Label>
            <Select
              value={cancellationHours}
              onValueChange={(v) => setCancellationHours(v as '12' | '24' | '48')}
            >
              <SelectTrigger aria-label={strings.owner.cancellationPresetLabel}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="12">{strings.owner.cancellationPresetOption(12)}</SelectItem>
                <SelectItem value="24">{strings.owner.cancellationPresetOption(24)}</SelectItem>
                <SelectItem value="48">{strings.owner.cancellationPresetOption(48)}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>{strings.owner.slotIntervalLabel}</Label>
            <Select
              value={slotIntervalMinutes}
              onValueChange={(v) => setSlotIntervalMinutes(v as '15' | '30' | '60')}
            >
              <SelectTrigger aria-label={strings.owner.slotIntervalLabel}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="15">{strings.owner.slotIntervalOption(15)}</SelectItem>
                <SelectItem value="30">{strings.owner.slotIntervalOption(30)}</SelectItem>
                <SelectItem value="60">{strings.owner.slotIntervalOption(60)}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="biz-lead">{strings.owner.leadTimeLabel}</Label>
            <Input id="biz-lead" type="number" min={0} max={10080} value={minLeadTimeMinutes} onChange={(e) => setMinLeadTimeMinutes(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="biz-buffer">{strings.owner.bufferLabel}</Label>
            <Input id="biz-buffer" type="number" min={0} max={120} value={bufferMinutes} onChange={(e) => setBufferMinutes(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="biz-advance">{strings.owner.maxAdvanceLabel}</Label>
            <Input id="biz-advance" type="number" min={1} max={365} value={maxAdvanceDays} onChange={(e) => setMaxAdvanceDays(e.target.value)} required />
          </div>

          <div className="pt-2 sm:col-span-2">
            <Button type="submit" isLoading={saving}>
              {strings.owner.saveSettings}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="font-display text-xl font-semibold text-foreground">
              {strings.owner.galleryHeading}
            </h3>
            <p className="mt-1 text-xs text-muted">
              {strings.owner.gallerySubtext(images.length, MAX_GALLERY_IMAGES)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={altText}
              onChange={(e) => setAltText(e.target.value)}
              placeholder={strings.owner.galleryAltPlaceholder}
              maxLength={200}
              aria-label={strings.owner.galleryAltPlaceholder}
              className="h-11 w-full text-xs sm:w-60"
            />
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              tabIndex={-1}
              aria-label={strings.owner.galleryUpload}
              onChange={(e) => void handleUpload(e)}
            />
            <Button
              type="button"
              size="sm"
              isLoading={uploading}
              disabled={images.length >= MAX_GALLERY_IMAGES}
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              {strings.owner.galleryUpload}
            </Button>
          </div>
        </div>

        {images.length === 0 ? (
          <p className="mt-6 rounded-xl border border-dashed border-border p-6 text-center text-sm text-secondary">
            {strings.owner.galleryEmpty}
          </p>
        ) : (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {images.map((img, idx) => (
              <div
                key={img.id}
                className="overflow-hidden rounded-xl border border-border bg-surface-muted/30"
              >
                <div className="relative aspect-[4/3] w-full bg-surface-muted">
                  <Image
                    src={img.thumbnailUrl || img.imageUrl}
                    alt={img.altText ?? business.name}
                    fill
                    sizes="(max-width: 640px) 100vw, 33vw"
                    className="object-cover"
                  />
                  {img.isCover ? (
                    <Badge variant="brand" className="absolute left-2 top-2">
                      <Star className="h-3 w-3" aria-hidden="true" />
                      {strings.owner.coverBadge}
                    </Badge>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1.5 p-2.5">
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={idx === 0 || reordering}
                      aria-label={`${strings.owner.moveUp}: ${strings.owner.photoNumber(idx + 1)}`}
                      onClick={() => {
                        const reordered = swapArrayItems(images, idx, idx - 1);
                        void handleReorder(
                          reordered.map((x) => x.id),
                          currentCoverId,
                        );
                      }}
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={idx === images.length - 1 || reordering}
                      aria-label={`${strings.owner.moveDown}: ${strings.owner.photoNumber(idx + 1)}`}
                      onClick={() => {
                        const reordered = swapArrayItems(images, idx, idx + 1);
                        void handleReorder(
                          reordered.map((x) => x.id),
                          currentCoverId,
                        );
                      }}
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                  <div className="flex items-center gap-1">
                    {!img.isCover ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          void handleReorder(
                            images.map((x) => x.id),
                            img.id,
                          )
                        }
                      >
                        {strings.owner.setCover}
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="text-danger hover:text-danger"
                      aria-label={`${strings.uploads.remove}: ${strings.owner.photoNumber(idx + 1)}`}
                      onClick={() => setDeleteTargetId(img.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={deleteTargetId !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTargetId(null);
        }}
        title={strings.owner.deletePhotoTitle}
        description={strings.owner.deletePhotoText}
        confirmLabel={strings.uploads.remove}
        destructive
        onConfirm={handleDelete}
      />
    </div>
  );
}
