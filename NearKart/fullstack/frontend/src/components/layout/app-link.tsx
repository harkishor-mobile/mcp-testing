import Link from 'next/link';
import * as React from 'react';
import { strings } from '@/config/strings';
import { cn } from '@/lib/cn';
import { isRouteAvailable } from '@/lib/route-availability';

export interface AppLinkProps extends Omit<React.ComponentProps<typeof Link>, 'href'> {
  href: string;
}

/**
 * Internal link that renders as a disabled "Soon" item while its page is not built yet,
 * so navigation never sends visitors to the 404 page.
 */
export function AppLink({ href, className, children, ...props }: AppLinkProps) {
  if (isRouteAvailable(href)) {
    return (
      <Link href={href} className={className} {...props}>
        {children}
      </Link>
    );
  }

  return (
    <span
      role="link"
      aria-disabled="true"
      className={cn(className, 'pointer-events-none cursor-default opacity-60')}
    >
      {children}
      {/* Visually hidden on tablets, where the header has no room for the extra label. */}
      <span className="ml-1.5 text-[0.7em] font-semibold uppercase tracking-wide md:max-lg:sr-only">
        {strings.common.soon}
      </span>
    </span>
  );
}
