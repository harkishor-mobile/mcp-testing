'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Layers } from 'lucide-react';
import Link from 'next/link';
import { CategoryIcon } from '@/components/discovery/category-icon';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { strings } from '@/config/strings';
import { discoveryApi } from '@/lib/api/discovery';
import { routes } from '@/lib/routes';
import type { CategoryItem } from '@/types/discovery';

export function CategoriesBrowser({
  initialCategories,
  limit,
  headingLevel: Heading = 'h3',
}: {
  initialCategories?: CategoryItem[];
  limit?: number;
  /** Use "h2" where the list sits directly under the page title. */
  headingLevel?: 'h2' | 'h3';
}) {
  const query = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => discoveryApi.listCategories(signal),
    initialData: initialCategories && initialCategories.length > 0 ? initialCategories : undefined,
    staleTime: 5 * 60 * 1000,
  });

  if (query.isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
        {Array.from({ length: limit ?? 6 }).map((_, idx) => (
          <Card key={idx} className="p-6">
            <Skeleton className="mb-4 h-11 w-11 rounded-xl" />
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="mt-2 h-4 w-full" />
          </Card>
        ))}
      </div>
    );
  }

  if (query.isError) {
    return (
      <Alert variant="error" title={strings.discovery.categoriesLoadError}>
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
    );
  }

  const allItems = query.data ?? [];
  const items = limit ? allItems.slice(0, limit) : allItems;

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<Layers className="h-6 w-6" aria-hidden="true" />}
        title={strings.discovery.categoriesEmptyTitle}
        description={strings.discovery.categoriesEmptyText}
      />
    );
  }

  return (
    <div className="nk-stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((category) => (
        <Link
          key={category.id}
          href={`${routes.search}?category=${encodeURIComponent(category.slug)}`}
          className="group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 rounded-2xl"
        >
          <Card className="flex h-full flex-col p-6 nk-lift">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand transition-[color,background-color,transform] duration-300 group-hover:scale-110 group-hover:bg-brand group-hover:text-brand-foreground">
              <CategoryIcon icon={category.icon} slug={category.slug} className="h-5 w-5" />
            </div>
            <Heading className="font-display text-lg font-semibold text-foreground group-hover:text-brand">
              {category.name}
            </Heading>
            {category.description ? (
              <p className="mt-1.5 text-sm leading-relaxed text-secondary">
                {category.description}
              </p>
            ) : null}
            <span className="mt-auto inline-flex items-center gap-1 pt-4 text-xs font-semibold text-brand">
              {strings.discovery.exploreCategory(category.name)}
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </Card>
        </Link>
      ))}
    </div>
  );
}
