import { Store } from 'lucide-react';
import Link from 'next/link';
import { LoadError } from '@/components/dashboard/load-error';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { strings } from '@/config/strings';
import { ApiClientError } from '@/lib/api-client';
import { routes } from '@/lib/routes';

/** Owner endpoints answer 404 until a studio exists; any other failure is a real, retryable error. */
export function isMissingBusinessError(error: unknown): boolean {
  return error instanceof ApiClientError && error.status === 404;
}

export function OwnerLoadError({
  title,
  error,
  onRetry,
}: {
  title: string;
  error: unknown;
  onRetry: () => void;
}) {
  if (!isMissingBusinessError(error)) {
    return <LoadError title={title} error={error} onRetry={onRetry} />;
  }
  return (
    <EmptyState
      icon={<Store className="h-6 w-6" aria-hidden="true" />}
      title={strings.owner.noBusinessTitle}
      description={strings.owner.noBusinessText}
      action={
        <Button asChild>
          <Link href={routes.owner.onboarding}>{strings.owner.startOnboarding}</Link>
        </Button>
      }
    />
  );
}
