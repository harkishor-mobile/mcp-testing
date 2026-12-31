import { api } from '@/lib/api-client';
import type { AuthUser, UpdateProfilePayload } from '@/types/auth';

export const usersApi = {
  getMyProfile(signal?: AbortSignal): Promise<AuthUser> {
    return api.get<AuthUser>('/users/me', { signal });
  },

  updateMyProfile(payload: UpdateProfilePayload): Promise<AuthUser> {
    return api.patch<AuthUser>('/users/me', payload);
  },
};
