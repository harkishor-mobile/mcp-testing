'use client';

import { useQuery } from '@tanstack/react-query';
import { ApiClientError } from '@/lib/api-client';
import { ownerApi } from '@/lib/api/dashboard';

/** The signed-in owner's studio. A 404 means none exists yet and is not retried. */
export function useOwnerBusiness(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['owner-business'],
    queryFn: ({ signal }) => ownerApi.getBusiness(signal),
    enabled: options?.enabled ?? true,
    retry: (count, error) =>
      error instanceof ApiClientError && error.status === 404 ? false : count < 1,
  });
}
