import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { strings } from '@/config/strings';
import { ApiClientError } from '@/lib/api-client';

/** API failure message with a retry button, shared by the customer and owner dashboards. */
export function LoadError({
  title,
  error,
  onRetry,
}: {
  title: string;
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <Alert variant="error" title={title}>
      <p>{error instanceof ApiClientError ? error.message : strings.dashboard.loadErrorText}</p>
      <Button type="button" variant="outline" size="sm" className="mt-3" onClick={onRetry}>
        {strings.errorPages.tryAgain}
      </Button>
    </Alert>
  );
}
