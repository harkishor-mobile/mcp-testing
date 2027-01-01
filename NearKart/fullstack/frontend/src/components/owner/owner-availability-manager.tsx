'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { LoadError } from '@/components/dashboard/load-error';
import { isMissingBusinessError, OwnerLoadError } from '@/components/owner/owner-load-error';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { siteConfig } from '@/config/site';
import { strings } from '@/config/strings';
import { useOwnerBusiness } from '@/hooks/use-owner-business';
import { ApiClientError } from '@/lib/api-client';
import { ownerApi } from '@/lib/api/dashboard';
import { sortWeeklyHours } from '@/lib/business-helpers';
import { formatInChicagoTime, formatTimezone } from '@/lib/formatters';
import { zonedLocalToUtcIso } from '@/lib/zoned-time';
import type { ImpactedBookingWarning } from '@/types/dashboard';
import type { BusinessHoursItem } from '@/types/discovery';

export function OwnerAvailabilityManager() {
  const queryClient = useQueryClient();
  const timezone = useOwnerBusiness().data?.timezone ?? siteConfig.timezone;
  const hoursQuery = useQuery({
    queryKey: ['owner-hours'],
    queryFn: ({ signal }) => ownerApi.getHours(signal),
  });
  const blockedQuery = useQuery({
    queryKey: ['owner-blocked-times'],
    queryFn: ({ signal }) => ownerApi.listBlockedTimes({ limit: 50 }, signal),
  });

  const [hoursDraftOverride, setHoursDraftOverride] = React.useState<BusinessHoursItem[] | null>(null);
  const [savingHours, setSavingHours] = React.useState(false);
  const [blockedStart, setBlockedStart] = React.useState('');
  const [blockedEnd, setBlockedEnd] = React.useState('');
  const [blockedReason, setBlockedReason] = React.useState('');
  const [addingBlocked, setAddingBlocked] = React.useState(false);
  const [deleteBlockedId, setDeleteBlockedId] = React.useState<string | null>(null);
  const [impacted, setImpacted] = React.useState<ImpactedBookingWarning[]>([]);
  const [error, setError] = React.useState<string | null>(null);

  const serverHours = React.useMemo(
    () => (hoursQuery.data ? sortWeeklyHours(hoursQuery.data) : []),
    [hoursQuery.data],
  );
  const hoursDraft = hoursDraftOverride ?? serverHours;

  const updateDay = (dayOfWeek: number, patch: Partial<BusinessHoursItem>) => {
    setHoursDraftOverride((prev) =>
      (prev ?? serverHours).map((item) =>
        item.dayOfWeek === dayOfWeek ? { ...item, ...patch } : item,
      ),
    );
  };

  const handleSaveHours = async () => {
    setError(null);
    setImpacted([]);
    // "HH:mm" strings compare correctly as text.
    const invalidDay = hoursDraft.find(
      (day) => !day.isClosed && (day.openTime ?? '') >= (day.closeTime ?? ''),
    );
    if (invalidDay) {
      setError(strings.owner.hoursInvalid(strings.business.dayNames[invalidDay.dayOfWeek] ?? ''));
      return;
    }
    setSavingHours(true);
    try {
      const res = await ownerApi.replaceHours(hoursDraft);
      if (res.impactedBookings && res.impactedBookings.length > 0) {
        setImpacted(res.impactedBookings);
      }
      setHoursDraftOverride(null);
      toast.success(strings.owner.hoursSaved);
      await queryClient.invalidateQueries({ queryKey: ['owner-hours'] });
      await queryClient.invalidateQueries({ queryKey: ['owner-business'] });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    } finally {
      setSavingHours(false);
    }
  };

  const handleAddBlocked = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setImpacted([]);
    const startAt = zonedLocalToUtcIso(blockedStart, timezone);
    const endAt = zonedLocalToUtcIso(blockedEnd, timezone);
    if (!startAt || !endAt) {
      setError(strings.owner.blockedInvalidTime);
      return;
    }
    if (startAt >= endAt) {
      setError(strings.owner.blockedInvalidRange);
      return;
    }
    setAddingBlocked(true);
    try {
      const res = await ownerApi.createBlockedTime({
        startAt,
        endAt,
        reason: blockedReason.trim() || undefined,
      });
      if (res.impactedBookings && res.impactedBookings.length > 0) {
        setImpacted(res.impactedBookings);
      }
      setBlockedStart('');
      setBlockedEnd('');
      setBlockedReason('');
      toast.success(strings.owner.blockedAdded);
      await queryClient.invalidateQueries({ queryKey: ['owner-blocked-times'] });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    } finally {
      setAddingBlocked(false);
    }
  };

  const handleDeleteBlocked = async () => {
    if (!deleteBlockedId) return;
    setError(null);
    try {
      await ownerApi.deleteBlockedTime(deleteBlockedId);
      setDeleteBlockedId(null);
      toast.success(strings.owner.blockedDeleted);
      await queryClient.invalidateQueries({ queryKey: ['owner-blocked-times'] });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    }
  };

  if (isMissingBusinessError(hoursQuery.error)) {
    return (
      <OwnerLoadError
        title={strings.owner.hoursLoadErrorTitle}
        error={hoursQuery.error}
        onRetry={() => void hoursQuery.refetch()}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h2 className="font-display text-3xl font-semibold text-foreground">
          {strings.owner.availabilityTitle}
        </h2>
        <p className="mt-1 text-sm text-secondary">{strings.owner.availabilitySubtitle}</p>
      </header>

      {error ? <Alert variant="error">{error}</Alert> : null}

      {impacted.length > 0 ? (
        <Alert variant="warning" title={strings.owner.impactedBookingsTitle}>
          <p>{strings.owner.impactedBookingsText}</p>
          <ul className="mt-2 list-disc pl-5 text-xs">
            {impacted.map((bk) => (
              <li key={bk.id}>
                {`${bk.bookingNumber} · ${formatInChicagoTime(bk.startAt, { timeZone: timezone })}`}
              </li>
            ))}
          </ul>
        </Alert>
      ) : null}

      <Card className="p-6">
        <h3 className="font-display text-xl font-semibold text-foreground">
          {strings.owner.hoursHeading}
        </h3>
        {hoursQuery.isPending ? (
          <Skeleton className="mt-4 h-64 w-full rounded-xl" aria-busy="true" />
        ) : hoursQuery.isError ? (
          <div className="mt-4">
            <LoadError
              title={strings.owner.hoursLoadErrorTitle}
              error={hoursQuery.error}
              onRetry={() => void hoursQuery.refetch()}
            />
          </div>
        ) : (
          <div className="nk-animate-in mt-4 space-y-3">
            {hoursDraft.map((day) => {
              const label = strings.business.dayNames[day.dayOfWeek] ?? '';
              return (
                <div
                  key={day.dayOfWeek}
                  className="grid items-center gap-3 rounded-xl border border-border p-3 sm:grid-cols-[130px_auto_1fr]"
                >
                  <span className="text-sm font-semibold text-foreground">{label}</span>
                  <label className="inline-flex min-h-11 items-center gap-2 text-xs text-secondary">
                    <input
                      type="checkbox"
                      checked={day.isClosed}
                      onChange={(e) =>
                        updateDay(day.dayOfWeek, {
                          isClosed: e.target.checked,
                          openTime: e.target.checked ? null : day.openTime ?? '09:00',
                          closeTime: e.target.checked ? null : day.closeTime ?? '18:00',
                        })
                      }
                      className="h-4 w-4 rounded border-border-field accent-brand"
                    />
                    {strings.owner.closedLabel}
                  </label>
                  {day.isClosed ? (
                    <span className="text-xs text-muted">{strings.business.closed}</span>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <Input
                        type="time"
                        aria-label={strings.owner.dayTimeAria(label, strings.owner.openLabel)}
                        value={day.openTime ?? '09:00'}
                        onChange={(e) => updateDay(day.dayOfWeek, { openTime: e.target.value })}
                        className="w-32"
                      />
                      <span className="text-xs text-muted">{'–'}</span>
                      <Input
                        type="time"
                        aria-label={strings.owner.dayTimeAria(label, strings.owner.closeLabel)}
                        value={day.closeTime ?? '18:00'}
                        onChange={(e) => updateDay(day.dayOfWeek, { closeTime: e.target.value })}
                        className="w-32"
                      />
                    </div>
                  )}
                </div>
              );
            })}
            <Button type="button" isLoading={savingHours} onClick={() => void handleSaveHours()}>
              {strings.owner.saveHours}
            </Button>
          </div>
        )}
      </Card>

      <Card className="p-6">
        <h3 className="font-display text-xl font-semibold text-foreground">
          {strings.owner.blockedHeading}
        </h3>
        <p className="mt-1 text-xs text-muted">{strings.owner.blockedTimezoneHint(formatTimezone(timezone))}</p>
        <form onSubmit={(e) => void handleAddBlocked(e)} className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="blk-start">{strings.owner.blockedStartLabel}</Label>
            <Input id="blk-start" type="datetime-local" value={blockedStart} onChange={(e) => setBlockedStart(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="blk-end">{strings.owner.blockedEndLabel}</Label>
            <Input id="blk-end" type="datetime-local" value={blockedEnd} onChange={(e) => setBlockedEnd(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-1 sm:col-span-2">
            <Label htmlFor="blk-reason">{strings.owner.blockedReasonLabel}</Label>
            <Input id="blk-reason" value={blockedReason} onChange={(e) => setBlockedReason(e.target.value)} maxLength={200} placeholder={strings.owner.blockedReasonPlaceholder} />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" isLoading={addingBlocked}>
              {strings.owner.addBlockedTime}
            </Button>
          </div>
        </form>

        <div className="mt-6 space-y-2">
          {blockedQuery.isPending ? (
            <Skeleton className="h-20 w-full rounded-xl" aria-busy="true" />
          ) : blockedQuery.isError ? (
            <LoadError
              title={strings.owner.blockedLoadErrorTitle}
              error={blockedQuery.error}
              onRetry={() => void blockedQuery.refetch()}
            />
          ) : blockedQuery.data.items.length === 0 ? (
            <p className="text-sm text-muted">{strings.owner.blockedEmpty}</p>
          ) : (
            blockedQuery.data.items.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3 text-sm"
              >
                <div>
                  <p className="font-medium text-foreground">
                    {strings.owner.timeRange(
                      formatInChicagoTime(item.startAt, { timeZone: timezone }),
                      formatInChicagoTime(item.endAt, { timeZone: timezone }),
                    )}
                  </p>
                  {item.reason ? <p className="text-xs text-muted">{item.reason}</p> : null}
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="text-danger hover:text-danger"
                  aria-label={strings.uploads.remove}
                  onClick={() => setDeleteBlockedId(item.id)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            ))
          )}
        </div>
      </Card>

      <ConfirmDialog
        open={deleteBlockedId !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteBlockedId(null);
        }}
        title={strings.owner.deleteBlockedTitle}
        description={strings.owner.deleteBlockedText}
        confirmLabel={strings.uploads.remove}
        destructive
        onConfirm={handleDeleteBlocked}
      />
    </div>
  );
}
