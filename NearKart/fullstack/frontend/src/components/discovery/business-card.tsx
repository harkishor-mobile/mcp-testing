'use client';

import { ArrowUpRight, BadgeCheck, MapPin, Sparkles, Star } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { strings } from '@/config/strings';
import { formatDistanceMiles, formatUsdFromCents } from '@/lib/formatters';
import { routes } from '@/lib/routes';
import type { PublicBusinessCard } from '@/types/discovery';

export interface BusinessCardProps {
  business: PublicBusinessCard;
}

/**
 * Editorial discovery card (NK-12).
 * Deliberately excludes `nextAvailableSlot` per ADR-13.
 */
export function BusinessCard({ business }: BusinessCardProps) {
  const href = routes.business(business.slug);
  const thumbUrl = business.coverImage?.thumbnailUrl ?? null;
  const fullUrl = business.coverImage?.imageUrl ?? null;
  const [useFallbackUrl, setUseFallbackUrl] = React.useState(false);
  const [imageFailed, setImageFailed] = React.useState(false);
  const coverUrl = imageFailed
    ? null
    : useFallbackUrl
      ? fullUrl
      : (thumbUrl ?? fullUrl);

  return (
    <Card className="group flex h-full flex-col overflow-hidden p-0 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-nk-md">
      <Link
        href={href}
        className="flex h-full flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-muted">
          {coverUrl ? (
            <Image
              src={coverUrl}
              alt={business.coverImage?.altText ?? business.name}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              onError={() => {
                if (!useFallbackUrl && thumbUrl && fullUrl && thumbUrl !== fullUrl) {
                  setUseFallbackUrl(true);
                } else {
                  setImageFailed(true);
                }
              }}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-soft via-surface-muted to-accent-soft text-brand/70">
              <Sparkles className="h-10 w-10" aria-hidden="true" />
            </div>
          )}

          {business.isVerified ? (
            <Badge
              variant="brand"
              className="absolute left-3 top-3 border-surface/50 bg-surface/92 text-brand shadow-nk-sm backdrop-blur-sm"
            >
              <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {strings.discovery.verified}
            </Badge>
          ) : null}
        </div>

        <div className="flex flex-1 flex-col p-5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display text-lg font-semibold leading-snug text-foreground group-hover:text-brand">
              {business.name}
            </h3>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-semibold text-foreground">
              <Star className="h-3.5 w-3.5 fill-accent text-accent" aria-hidden="true" />
              {business.reviewCount > 0 ? business.averageRating.toFixed(1) : strings.discovery.noRatingYet}
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-secondary">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
              {`${business.city}, ${business.state}`}
            </span>
            {business.distanceMiles !== null ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formatDistanceMiles(business.distanceMiles)}</span>
              </>
            ) : null}
            {business.reviewCount > 0 ? (
              <>
                <span aria-hidden="true">·</span>
                <span>{strings.discovery.reviewCount(business.reviewCount)}</span>
              </>
            ) : null}
          </div>

          {business.categories.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {business.categories.slice(0, 3).map((cat) => (
                <Badge key={cat.id} variant="neutral" className="text-[11px] font-medium">
                  {cat.name}
                </Badge>
              ))}
            </div>
          ) : null}

          <div className="mt-auto pt-4">
            <div className="flex items-center justify-between border-t border-border/70 pt-4 text-sm">
              <span className="font-semibold text-foreground tabular-nums">
                {business.startingPriceCents !== null
                  ? strings.discovery.startingFrom(formatUsdFromCents(business.startingPriceCents))
                  : strings.discovery.viewProfile}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand">
                {strings.discovery.viewProfile}
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
              </span>
            </div>
          </div>
        </div>
      </Link>
    </Card>
  );
}
