'use client';

import Image from 'next/image';
import * as React from 'react';
import { cn } from '@/lib/cn';
import type { AuthUser } from '@/types/auth';

/** Round profile photo; shows the initials when there is no photo or it cannot be loaded. */
export function UserAvatar({
  user,
  className,
}: {
  user: Pick<AuthUser, 'firstName' | 'lastName' | 'avatarUrl'>;
  className?: string;
}) {
  const [failedUrl, setFailedUrl] = React.useState<string | null>(null);
  const url = user.avatarUrl;

  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-soft text-xs font-semibold text-brand',
        className,
      )}
    >
      {url && url !== failedUrl ? (
        <Image
          src={url}
          alt=""
          fill
          sizes="48px"
          className="object-cover"
          onError={() => setFailedUrl(url)}
        />
      ) : (
        `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase()
      )}
    </span>
  );
}
