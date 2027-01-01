'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Plus, Trash2, Upload } from 'lucide-react';
import Image from 'next/image';
import * as React from 'react';
import { toast } from 'sonner';
import { isMissingBusinessError, OwnerLoadError } from '@/components/owner/owner-load-error';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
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
import { strings } from '@/config/strings';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { ApiClientError } from '@/lib/api-client';
import { ownerApi } from '@/lib/api/dashboard';
import { discoveryApi } from '@/lib/api/discovery';
import {
  centsToDollarInput,
  dollarsToCents,
  swapArrayItems,
  validateImageFile,
} from '@/lib/dashboard-helpers';
import { formatDurationMinutes, formatUsdFromCents } from '@/lib/formatters';
import type { OwnerServiceItem } from '@/types/dashboard';

export function OwnerServicesManager() {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = React.useState('');
  const search = useDebouncedValue(searchInput.trim(), 300);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<OwnerServiceItem | null>(null);
  const [name, setName] = React.useState('');
  const [categoryId, setCategoryId] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [durationMinutes, setDurationMinutes] = React.useState('60');
  const [priceDollars, setPriceDollars] = React.useState('65.00');
  const [saving, setSaving] = React.useState(false);
  const [deactivateTarget, setDeactivateTarget] = React.useState<OwnerServiceItem | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [reordering, setReordering] = React.useState(false);
  const [warning, setWarning] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const servicesQuery = useQuery({
    queryKey: ['owner-services', search],
    queryFn: ({ signal }) =>
      ownerApi.listServices(
        { limit: 100, sortBy: 'displayOrder', search: search || undefined },
        signal,
      ),
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => discoveryApi.listCategories(signal),
    staleTime: 5 * 60 * 1000,
  });

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCategoryId(categoriesQuery.data?.[0]?.id ?? '');
    setDescription('');
    setDurationMinutes('60');
    setPriceDollars('65.00');
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (svc: OwnerServiceItem) => {
    setEditing(svc);
    setName(svc.name);
    setCategoryId(svc.categoryId);
    setDescription(svc.description ?? '');
    setDurationMinutes(String(svc.durationMinutes));
    setPriceDollars(centsToDollarInput(svc.priceCents));
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const priceCents = dollarsToCents(priceDollars);
    const dur = Number(durationMinutes);
    const invalid =
      (!categoryId && strings.owner.serviceCategoryRequired) ||
      ((!Number.isInteger(dur) || dur < 15 || dur > 480) && strings.owner.serviceDurationInvalid) ||
      (priceCents === null && strings.owner.servicePriceInvalid);
    if (invalid || priceCents === null) {
      setFormError(invalid || strings.owner.servicePriceInvalid);
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        const res = await ownerApi.updateService(editing.id, {
          name: name.trim(),
          categoryId,
          // An empty string clears the stored description.
          description: description.trim(),
          durationMinutes: dur,
          priceCents,
        });
        if (res.warning) setWarning(res.warning);
        toast.success(strings.owner.serviceSaved);
      } else {
        await ownerApi.createService({
          name: name.trim(),
          categoryId,
          description: description.trim() || undefined,
          durationMinutes: dur,
          priceCents,
        });
        toast.success(strings.owner.serviceCreated);
      }
      setModalOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['owner-services'] });
      await queryClient.invalidateQueries({ queryKey: ['owner-business'] });
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async () => {
    if (!deactivateTarget) return;
    setError(null);
    try {
      const res = await ownerApi.deactivateService(deactivateTarget.id);
      if (res.businessAutoPaused || res.warning) {
        setWarning(res.warning ?? strings.owner.autoPausedWarning);
      }
      setDeactivateTarget(null);
      await queryClient.invalidateQueries({ queryKey: ['owner-services'] });
      await queryClient.invalidateQueries({ queryKey: ['owner-business'] });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    }
  };

  const handleReactivate = async (svc: OwnerServiceItem) => {
    setError(null);
    try {
      await ownerApi.updateService(svc.id, { isActive: true });
      await queryClient.invalidateQueries({ queryKey: ['owner-services'] });
      await queryClient.invalidateQueries({ queryKey: ['owner-business'] });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    }
  };

  const handleServiceImage = async (serviceId: string, file: File | undefined) => {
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
    try {
      await ownerApi.uploadServiceImage(serviceId, file);
      await queryClient.invalidateQueries({ queryKey: ['owner-services'] });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    }
  };

  const handleRemoveImage = async (serviceId: string) => {
    setError(null);
    try {
      await ownerApi.deleteServiceImage(serviceId);
      await queryClient.invalidateQueries({ queryKey: ['owner-services'] });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    }
  };

  const handleReorder = async (nextList: OwnerServiceItem[]) => {
    setError(null);
    setReordering(true);
    try {
      await ownerApi.reorderServices(nextList.map((s) => s.id));
      await queryClient.invalidateQueries({ queryKey: ['owner-services'] });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    } finally {
      setReordering(false);
    }
  };

  const items = servicesQuery.data?.items ?? [];

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-semibold text-foreground">
            {strings.owner.servicesTitle}
          </h2>
          <p className="mt-1 text-sm text-secondary">{strings.owner.servicesSubtitle}</p>
        </div>
        <Button
          type="button"
          disabled={isMissingBusinessError(servicesQuery.error)}
          onClick={openCreate}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {strings.owner.addService}
        </Button>
      </header>

      <Input
        type="search"
        value={searchInput}
        onChange={(e) => setSearchInput(e.target.value)}
        placeholder={strings.owner.servicesSearchPlaceholder}
        aria-label={strings.owner.servicesSearchPlaceholder}
        maxLength={100}
        className="max-w-sm"
      />

      {warning ? <Alert variant="warning">{warning}</Alert> : null}
      {error ? <Alert variant="error">{error}</Alert> : null}

      {servicesQuery.isPending ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2, 3].map((k) => (
            <Skeleton key={k} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : servicesQuery.isError ? (
        <OwnerLoadError
          title={strings.owner.servicesLoadErrorTitle}
          error={servicesQuery.error}
          onRetry={() => void servicesQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title={search ? strings.owner.servicesSearchEmptyTitle : strings.owner.servicesEmptyTitle}
          description={search ? strings.owner.servicesSearchEmptyText : strings.owner.servicesEmptyText}
          action={
            search ? undefined : (
              <Button type="button" onClick={openCreate}>
                {strings.owner.addService}
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-3">
          {items.map((svc, idx) => (
            <Card key={svc.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-4">
                {svc.imageUrl ? (
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-surface-muted">
                    <Image
                      src={svc.imageUrl}
                      alt={svc.name}
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  </div>
                ) : null}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-foreground">{svc.name}</h3>
                    <Badge variant={svc.isActive ? 'success' : 'neutral'}>
                      {svc.isActive ? strings.owner.serviceActive : strings.owner.serviceInactive}
                    </Badge>
                    <Badge variant="neutral">{svc.category.name}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {`${formatDurationMinutes(svc.durationMinutes)} · ${formatUsdFromCents(svc.priceCents)}`}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {!search ? (
                  <>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={idx === 0 || reordering}
                      aria-label={strings.owner.moveUp}
                      onClick={() => void handleReorder(swapArrayItems(items, idx, idx - 1))}
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={idx === items.length - 1 || reordering}
                      aria-label={strings.owner.moveDown}
                      onClick={() => void handleReorder(swapArrayItems(items, idx, idx + 1))}
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </>
                ) : null}

                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-border-strong px-3.5 text-xs font-medium focus-within:ring-2 focus-within:ring-brand hover:bg-surface-muted pointer-coarse:min-h-11">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{strings.owner.serviceImageUpload}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      void handleServiceImage(svc.id, f);
                    }}
                  />
                </label>

                {svc.imageUrl ? (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="text-danger hover:text-danger"
                    aria-label={strings.owner.serviceImageRemove}
                    onClick={() => void handleRemoveImage(svc.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                ) : null}

                <Button type="button" size="sm" variant="outline" onClick={() => openEdit(svc)}>
                  {strings.owner.editService}
                </Button>

                {svc.isActive ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-danger hover:text-danger"
                    onClick={() => setDeactivateTarget(svc)}
                  >
                    {strings.owner.deactivateAction}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void handleReactivate(svc)}
                  >
                    {strings.owner.reactivateAction}
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent aria-describedby={undefined} className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="pr-8">
              {editing ? strings.owner.editService : strings.owner.addService}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
            {formError ? <Alert variant="error">{formError}</Alert> : null}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="svc-name">{strings.owner.serviceNameLabel}</Label>
              <Input id="svc-name" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={150} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>{strings.owner.serviceCategoryLabel}</Label>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger aria-label={strings.owner.serviceCategoryLabel}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(categoriesQuery.data ?? []).map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      {cat.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="svc-dur">{strings.owner.serviceDurationLabel}</Label>
                <Input id="svc-dur" type="number" min={15} max={480} value={durationMinutes} onChange={(e) => setDurationMinutes(e.target.value)} required />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="svc-price">{strings.owner.servicePriceLabel}</Label>
                <Input id="svc-price" type="number" min={0.5} max={10000} step={0.01} value={priceDollars} onChange={(e) => setPriceDollars(e.target.value)} required />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="svc-desc">{strings.owner.serviceDescLabel}</Label>
              <textarea
                id="svc-desc"
                rows={2}
                maxLength={1000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-border-strong bg-surface px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                {strings.common.cancel}
              </Button>
              <Button type="submit" isLoading={saving}>
                {strings.owner.saveService}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deactivateTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeactivateTarget(null);
        }}
        title={strings.owner.deactivateTitle}
        description={strings.owner.deactivateText}
        confirmLabel={strings.owner.deactivateAction}
        destructive
        onConfirm={handleDeactivate}
      />
    </div>
  );
}
