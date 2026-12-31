import { Loader2 } from 'lucide-react';
import * as React from 'react';
import { strings } from '@/config/strings';
import { cn } from '@/lib/cn';

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('nk-skeleton rounded-lg', className)} aria-hidden="true" {...props} />;
}

export function Spinner({
  label = strings.common.loading,
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <span role="status" aria-live="polite" className="inline-flex items-center gap-2 text-sm text-secondary">
      <Loader2 className={cn('h-4 w-4 animate-spin text-brand', className)} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
