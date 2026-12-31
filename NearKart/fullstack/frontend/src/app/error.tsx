'use client';

import { AlertCircle, RotateCcw } from 'lucide-react';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { strings } from '@/config/strings';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 py-20 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-danger-soft text-danger">
        <AlertCircle className="h-6 w-6" aria-hidden="true" />
      </div>
      <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
        {strings.errorPages.errorTitle}
      </h1>
      <p className="mt-2 text-sm text-secondary leading-relaxed">
        {strings.errorPages.errorText}
      </p>
      <Button className="mt-6" onClick={reset}>
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        {strings.errorPages.tryAgain}
      </Button>
    </section>
  );
}
