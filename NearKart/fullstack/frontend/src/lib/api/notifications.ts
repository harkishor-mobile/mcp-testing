import { api } from '@/lib/api-client';

export type DevicePlatform = 'WEB' | 'ANDROID' | 'IOS';

export interface DeviceTokenSummary {
  id: string;
  platform: DevicePlatform;
  deviceName: string | null;
  isActive: boolean;
  tokenSuffix: string;
  lastSeenAt: string;
  lastUsedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PushNotificationStatus {
  pushNotificationsEnabled: boolean;
  fcmConfigured: boolean;
  activeDeviceCount: number;
  devices: DeviceTokenSummary[];
}

export const notificationsApi = {
  registerDeviceToken(payload: {
    token: string;
    platform: DevicePlatform;
    deviceName?: string;
  }): Promise<DeviceTokenSummary> {
    return api.post<DeviceTokenSummary>('/notifications/devices', payload);
  },

  removeDeviceToken(token: string): Promise<{ removed: boolean }> {
    return api.delete<{ removed: boolean }>('/notifications/devices', { token });
  },

  removeDeviceTokenById(id: string): Promise<{ removed: boolean }> {
    return api.delete<{ removed: boolean }>(`/notifications/devices/${encodeURIComponent(id)}`);
  },

  getStatus(signal?: AbortSignal): Promise<PushNotificationStatus> {
    return api.get<PushNotificationStatus>('/notifications/status', { signal });
  },

  updatePreference(pushNotificationsEnabled: boolean): Promise<{
    pushNotificationsEnabled: boolean;
  }> {
    return api.patch<{ pushNotificationsEnabled: boolean }>('/notifications/preferences', {
      pushNotificationsEnabled,
    });
  },
};
