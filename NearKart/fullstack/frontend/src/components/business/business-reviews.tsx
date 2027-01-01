'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, MessageSquare, Search, Star } from 'lucide-react';
import * as React from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { strings } from '@/config/strings';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { discoveryApi } from '@/lib/api/discovery';
import { formatInChicagoTime } from '@/lib/formatters';
import type { ReviewSortOption } from '@/types/discovery';

function StarRow({ rating }: { rating: number }) {
  return (
    <div
      className="flex items-center gap-0.5"
      aria-label={strings.business.reviewRatingAria(rating)}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={
            star <= rating
              ? 'h-4 w-4 fill-accent text-accent'
              : 'h-4 w-4 text-border-strong'
          }
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

/**
 * Public verified reviews list (exposes author firstName + lastInitial only — zero private PII).
 */
export function BusinessReviews({
  slug,
  averageRating,
  reviewCount,
}: {
  slug: string;
  averageRating: number;
  reviewCount: number;
}) {
  const [page, setPage] = React.useState(1);
  const [sort, setSort] = React.useState<ReviewSortOption>('newest');
  const [minRating, setMinRating] = React.useState<number | undefined>(undefined);
  const [searchInput, setSearchInput] = React.useState('');
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 300);

  const query = useQuery({
    queryKey: ['business-reviews', slug, page, sort, minRating, debouncedSearch],
    queryFn: ({ signal }) =>
      discoveryApi.listBusinessReviews(
        slug,
        {
          page,
          limit: 6,
          sort,
          minRating,
          search: debouncedSearch || undefined,
        },
        signal,
      ),
    placeholderData: keepPreviousData,
  });

  const data = query.data;
  const items = data?.items ?? [];

  return (
    <section aria-labelledby="reviews-heading" className="scroll-mt-24">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2
            id="reviews-heading"
            className="font-display text-2xl font-semibold text-foreground"
          >
            {strings.business.reviewsHeading}
          </h2>
          {reviewCount > 0 ? (
            <div className="mt-1 flex items-center gap-2 text-sm text-secondary">
              <Star className="h-4 w-4 fill-accent text-accent" aria-hidden="true" />
              <span className="font-semibold text-foreground tabular-nums">
                {averageRating.toFixed(1)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{strings.discovery.reviewCount(reviewCount)}</span>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label={strings.business.reviewsSearchPlaceholder}
              placeholder={strings.business.reviewsSearchPlaceholder}
              value={searchInput}
              onChange={(event) => {
                setSearchInput(event.target.value);
                setPage(1);
              }}
              className="h-9 pointer-coarse:h-11 w-[190px] pl-8 text-sm"
            />
          </div>

          <Select
            value={minRating !== undefined ? String(minRating) : '__all__'}
            onValueChange={(value) => {
              setMinRating(value === '__all__' ? undefined : Number(value));
              setPage(1);
            }}
          >
            <SelectTrigger className="h-9 pointer-coarse:h-11 w-[135px]" aria-label={strings.business.reviewsAllRatings}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">{strings.business.reviewsAllRatings}</SelectItem>
              {[5, 4, 3, 2, 1].map((stars) => (
                <SelectItem key={stars} value={String(stars)}>
                  {strings.business.reviewsMinRating(stars)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={sort}
            onValueChange={(value) => {
              setSort(value as ReviewSortOption);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-9 pointer-coarse:h-11 w-[145px]" aria-label={strings.business.reviewsSortLabel}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">{strings.business.reviewsSortNewest}</SelectItem>
              <SelectItem value="highest">{strings.business.reviewsSortHighest}</SelectItem>
              <SelectItem value="lowest">{strings.business.reviewsSortLowest}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="mt-6">
        {query.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2" aria-hidden="true">
            {[1, 2, 3, 4].map((key) => (
              <Card key={key} className="space-y-3 p-5">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
              </Card>
            ))}
          </div>
        ) : query.isError ? (
          <Alert variant="error" title={strings.business.reviewsErrorTitle}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => void query.refetch()}
            >
              {strings.errorPages.tryAgain}
            </Button>
          </Alert>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<MessageSquare className="h-6 w-6" aria-hidden="true" />}
            title={strings.business.reviewsEmptyTitle}
            description={strings.business.reviewsEmptyText}
          />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {items.map((review) => (
                <Card key={review.id} className="flex flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {strings.business.reviewAuthor(
                          review.author.firstName,
                          review.author.lastInitial,
                        )}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {formatInChicagoTime(review.createdAt, {
                          hour: undefined,
                          minute: undefined,
                        })}
                      </p>
                    </div>
                    <StarRow rating={review.rating} />
                  </div>
                  {review.comment ? (
                    <p className="mt-3 text-sm leading-relaxed text-secondary">
                      {review.comment}
                    </p>
                  ) : null}
                </Card>
              ))}
            </div>

            {data && data.totalPages > 1 ? (
              <div className="mt-6 flex items-center justify-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={data.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  {strings.discovery.previousPage}
                </Button>
                <span className="text-sm text-secondary tabular-nums">
                  {strings.discovery.pageIndicator(data.page, data.totalPages)}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={data.page >= data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  {strings.discovery.nextPage}
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
