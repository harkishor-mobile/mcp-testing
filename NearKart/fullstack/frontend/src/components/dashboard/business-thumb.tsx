'use client';

import { useQuery } from '@tanstack/react-query';
import { Store } from 'lucide-react';
import Image from 'next/image';
import * as React from 'react';
import { discoveryApi } from '@/lib/api/discovery';
import { cn } from '@/lib/cn';

/**
 * Studio cover photo. Booking responses carry no image, so it comes from the public profile, which
 * is unavailable for paused studios: those keep the icon.
 */
export function BusinessThumb({ slug, className }: { slug?: string; className?: string }) {
  const [failedUrl, setFailedUrl] = React.useState<string | null>(null);
  const query = useQuery({
    queryKey: ['business-profile', slug],
    queryFn: ({ signal }) => discoveryApi.getBusinessBySlug(slug ?? '', signal),
    enabled: Boolean(slug),
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
  const images = query.data?.images ?? [];
  const cover = images.find((image) => image.isCover) ?? images[0];
  const url = cover ? cover.thumbnailUrl || cover.imageUrl : null;

  return (
    <div
      className={cn(
        'relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-brand-soft text-brand',
        className,
      )}
    >
      {url && url !== failedUrl ? (
        <Image
          src={url}
          alt=""
          fill
          sizes="80px"
          onError={() => setFailedUrl(url)}
          className="object-cover"
        />
      ) : (
        <Store className="h-6 w-6" aria-hidden="true" />
      )}
    </div>
  );
}
