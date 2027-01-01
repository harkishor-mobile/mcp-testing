'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, BellOff, Trash2 } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { strings } from '@/config/strings';
import { useAuth } from '@/contexts/auth-context';
import { ApiClientError } from '@/lib/api-client';
import { notificationsApi } from '@/lib/api/notifications';
import { isFirebaseWebConfigured } from '@/lib/firebase-config';
import {
  getBrowserNotificationPermission,
  syncWebFcmTokenForUser,
  type BrowserPermissionState,
} from '@/lib/firebase-messaging';

function subscribeNotificationPermission(callback: () => void): () => void {
  if (typeof navigator === 'undefined' || !('permissions' in navigator)) {
    return () => {};
  }
  let cancelled = false;
  let statusRef: PermissionStatus | null = null;
  void navigator.permissions
    .query({ name: 'notifications' as PermissionName })
    .then((perm) => {
      if (cancelled) return;
      statusRef = perm;
      perm.addEventListener('change', callback);
    })
    .catch(() => {});
  return () => {
    cancelled = true;
    statusRef?.removeEventListener('change', callback);
  };
}

export function PushPreferencesCard() {
  const { user, isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const [enabling, setEnabling] = React.useState(false);
  const [updatingPref, setUpdatingPref] = React.useState(false);
  const [removingId, setRemovingId] = React.useState<string | null>(null);
  const [permissionOverride, setPermissionOverride] =
    React.useState<BrowserPermissionState | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const webConfigured = isFirebaseWebConfigured();
  const livePermission = React.useSyncExternalStore<BrowserPermissionState>(
    subscribeNotificationPermission,
    getBrowserNotificationPermission,
    () => 'default',
  );
  const permission = permissionOverride ?? livePermission;

  const statusQuery = useQuery({
    queryKey: ['push-notifications', 'status', user?.id],
    queryFn: ({ signal }) => notificationsApi.getStatus(signal),
    enabled: isAuthenticated && Boolean(user),
  });

  const handleEnableBrowserPush = async () => {
    if (!user) return;
    setError(null);
    setEnabling(true);
    try {
      const token = await syncWebFcmTokenForUser({
        userId: user.id,
        requestPermission: true,
        force: true,
        registerFn: async (fcmToken, deviceName) => {
          await notificationsApi.registerDeviceToken({
            token: fcmToken,
            platform: 'WEB',
            deviceName,
          });
        },
      });
      const nextPerm = getBrowserNotificationPermission();
      setPermissionOverride(nextPerm);
      if (token) {
        toast.success(strings.push.enabledToast);
        await queryClient.invalidateQueries({ queryKey: ['push-notifications', 'status'] });
      } else if (nextPerm === 'denied') {
        toast.error(strings.push.deniedToast);
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    } finally {
      setEnabling(false);
    }
  };

  const handleTogglePreference = async (nextEnabled: boolean) => {
    setError(null);
    setUpdatingPref(true);
    try {
      await notificationsApi.updatePreference(nextEnabled);
      toast.success(strings.push.prefUpdated);
      await queryClient.invalidateQueries({ queryKey: ['push-notifications', 'status'] });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    } finally {
      setUpdatingPref(false);
    }
  };

  const handleRemoveDevice = async (id: string) => {
    setError(null);
    setRemovingId(id);
    try {
      await notificationsApi.removeDeviceTokenById(id);
      toast.success(strings.push.deviceRemoved);
      await queryClient.invalidateQueries({ queryKey: ['push-notifications', 'status'] });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : strings.errors.generic);
    } finally {
      setRemovingId(null);
    }
  };

  const status = statusQuery.data;

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-foreground">
            {strings.push.title}
          </h2>
          <p className="mt-1 text-sm text-secondary">{strings.push.subtitle}</p>
        </div>
        {status ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            isLoading={updatingPref}
            onClick={() => void handleTogglePreference(!status.pushNotificationsEnabled)}
          >
            {status.pushNotificationsEnabled ? (
              <>
                <BellOff className="h-4 w-4" aria-hidden="true" />
                {strings.push.turnOff}
              </>
            ) : (
              <>
                <Bell className="h-4 w-4" aria-hidden="true" />
                {strings.push.turnOn}
              </>
            )}
          </Button>
        ) : null}
      </div>

      {error ? (
        <Alert variant="error" className="mt-4">
          {error}
        </Alert>
      ) : null}

      <div className="mt-4 space-y-3">
        {!webConfigured ? (
          <p className="text-sm text-muted">{strings.push.unconfiguredText}</p>
        ) : permission === 'unsupported' ? (
          <p className="text-sm text-muted">{strings.push.unsupportedText}</p>
        ) : permission === 'denied' ? (
          <Alert variant="info">{strings.push.deniedText}</Alert>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              size="sm"
              isLoading={enabling}
              onClick={() => void handleEnableBrowserPush()}
            >
              {enabling ? (
                strings.push.enabling
              ) : (
                <>
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  {strings.push.enableButton}
                </>
              )}
            </Button>
            {status ? (
              <span className="text-xs text-muted">
                {status.pushNotificationsEnabled
                  ? strings.push.prefEnabled
                  : strings.push.prefDisabled}
              </span>
            ) : null}
          </div>
        )}
      </div>

      {status ? (
        <div className="mt-6 border-t border-border pt-5">
          <h3 className="text-sm font-semibold text-foreground">
            {strings.push.activeDevicesHeading}
          </h3>
          {status.devices.length === 0 ? (
            <p className="mt-2 text-xs text-muted">{strings.push.noDevices}</p>
          ) : (
            <ul className="mt-3 divide-y divide-border rounded-xl border border-border">
              {status.devices.map((device) => (
                <li
                  key={device.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">
                      {device.deviceName ?? strings.push.deviceFallback}
                    </p>
                    <p className="text-xs text-muted">
                      {`${device.platform} · ${strings.push.tokenSuffixLabel(device.tokenSuffix)}`}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-danger hover:text-danger"
                    isLoading={removingId === device.id}
                    onClick={() => void handleRemoveDevice(device.id)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    {strings.push.removeDevice}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </Card>
  );
}
