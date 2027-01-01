import * as React from 'react';

/** One label/value pair inside a `<dl>`. */
export function DetailItem({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs uppercase tracking-wider text-muted">{label}</dt>
      <dd className="mt-1 break-words font-medium text-foreground">{children}</dd>
    </div>
  );
}
