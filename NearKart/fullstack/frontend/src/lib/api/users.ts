import { api } from '@/lib/api-client';
import type { AuthUser, UpdateProfilePayload } from '@/types/auth';

export const usersApi = {
  getMyProfile(signal?: AbortSignal): Promise<AuthUser> {
    return api.get<AuthUser>('/users/me', { signal });
  },

  updateMyProfile(payload: UpdateProfilePayload): Promise<AuthUser> {
    return api.patch<AuthUser>('/users/me', payload);
  },

  uploadMyAvatar(file: File): Promise<AuthUser> {
    const formData = new FormData();
    formData.append('file', file);
    return api.post<AuthUser>('/users/me/avatar', formData);
  },

  deleteMyAvatar(): Promise<AuthUser> {
    return api.delete<AuthUser>('/users/me/avatar');
  },
};
