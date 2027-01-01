'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import * as React from 'react';
import { BusinessCard } from '@/components/discovery/business-card';
import { BusinessCardSkeletonGrid } from '@/components/discovery/business-card-skeleton';
import { LocationAutocomplete } from '@/components/discovery/location-autocomplete';
import { SearchFilters } from '@/components/discovery/search-filters';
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { strings } from '@/config/strings';
import { discoveryApi } from '@/lib/api/discovery';
import { routes } from '@/lib/routes';
import {
  countActiveFilters,
  DEFAULT_RADIUS_MILES,
  EMPTY_SEARCH_FILTERS,
  parseSearchFilterState,
  serializeSearchFilterState,
  toSearchApiParams,
  type SearchFilterState,
} from '@/lib/search-params';
import type { BusinessSearchSort, CategoryItem } from '@/types/discovery';

interface ActiveChip {
  key: string;
  label: string;
  onRemove: () => void;
}

export function SearchExperience({
  initialCategories,
}: {
  initialCategories?: CategoryItem[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchParamsString = searchParams.toString();

  const filters = React.useMemo(
    () => parseSearchFilterState(new URLSearchParams(searchParamsString)),
    [searchParamsString],
  );

  const [keywordState, setKeywordState] = React.useState<{ base: string; draft: string }>({
    base: filters.q,
    draft: filters.q,
  });
  const [locationState, setLocationState] = React.useState<{ base: string; draft: string }>({
    base: filters.locationLabel,
    draft: filters.locationLabel,
  });
  const [mobileFiltersOpen, setMobileFiltersOpen] = React.useState(false);

  const keywordDraft = keywordState.base === filters.q ? keywordState.draft : filters.q;
  const locationDraft =
    locationState.base === filters.locationLabel ? locationState.draft : filters.locationLabel;

  const setKeywordDraft = React.useCallback(
    (draft: string) => setKeywordState({ base: filters.q, draft }),
    [filters.q],
  );
  const setLocationDraft = React.useCallback(
    (draft: string) => setLocationState({ base: filters.locationLabel, draft }),
    [filters.locationLabel],
  );

  const updateUrl = React.useCallback(
    (next: SearchFilterState, mode: 'push' | 'replace' = 'push') => {
      const qs = serializeSearchFilterState(next);
      const target = `${routes.search}${qs}`;
      if (mode === 'replace') {
        router.replace(target, { scroll: false });
      } else {
        router.push(target, { scroll: false });
      }
    },
    [router],
  );

  const patchFilters = React.useCallback(
    (patch: Partial<SearchFilterState>) => {
      updateUrl({ ...filters, ...patch });
    },
    [filters, updateUrl],
  );

  const resetAllFilters = React.useCallback(() => {
    setKeywordDraft('');
    setLocationDraft('');
    updateUrl(EMPTY_SEARCH_FILTERS);
  }, [setKeywordDraft, setLocationDraft, updateUrl]);

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => discoveryApi.listCategories(signal),
    initialData: initialCategories && initialCategories.length > 0 ? initialCategories : undefined,
    staleTime: 5 * 60 * 1000,
  });

  const apiParams = React.useMemo(() => toSearchApiParams(filters), [filters]);

  const searchQuery = useQuery({
    queryKey: ['businesses-search', apiParams],
    queryFn: ({ signal }) => discoveryApi.searchBusinesses(apiParams, signal),
    placeholderData: keepPreviousData,
  });

  const categories = React.useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const hasCoords = filters.lat !== undefined && filters.lng !== undefined;
  const activeFilterCount = countActiveFilters(filters);

  const chips = React.useMemo<ActiveChip[]>(() => {
    const list: ActiveChip[] = [];
    if (filters.q) {
      list.push({
        key: 'q',
        label: strings.discovery.chipQuery(filters.q),
        onRemove: () => patchFilters({ q: '', page: 1 }),
      });
    }
    if (filters.category) {
      const catName =
        categories.find((c) => c.slug === filters.category)?.name ?? filters.category;
      list.push({
        key: 'category',
        label: catName,
        onRemove: () => patchFilters({ category: '', page: 1 }),
      });
    }
    if (hasCoords) {
      list.push({
        key: 'location',
        label: strings.discovery.chipLocation(filters.locationLabel || 'Austin, TX'),
        onRemove: () => {
          setLocationDraft('');
          patchFilters({
            lat: undefined,
            lng: undefined,
            locationLabel: '',
            radiusMiles: DEFAULT_RADIUS_MILES,
            sort: filters.sort === 'distance' ? 'relevance' : filters.sort,
            page: 1,
          });
        },
      });
      if (filters.radiusMiles !== DEFAULT_RADIUS_MILES) {
        list.push({
          key: 'radius',
          label: strings.discovery.chipRadius(filters.radiusMiles),
          onRemove: () => patchFilters({ radiusMiles: DEFAULT_RADIUS_MILES, page: 1 }),
        });
      }
    }
    if (filters.minPriceDollars) {
      list.push({
        key: 'minPrice',
        label: strings.discovery.chipMinPrice(filters.minPriceDollars),
        onRemove: () => patchFilters({ minPriceDollars: '', page: 1 }),
      });
    }
    if (filters.maxPriceDollars) {
      list.push({
        key: 'maxPrice',
        label: strings.discovery.chipMaxPrice(filters.maxPriceDollars),
        onRemove: () => patchFilters({ maxPriceDollars: '', page: 1 }),
      });
    }
    if (filters.minRating !== undefined) {
      list.push({
        key: 'minRating',
        label: strings.discovery.chipMinRating(filters.minRating),
        onRemove: () => patchFilters({ minRating: undefined, page: 1 }),
      });
    }
    return list;
  }, [categories, filters, hasCoords, patchFilters, setLocationDraft]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    patchFilters({ q: keywordDraft.trim(), page: 1 });
  };

  const data = searchQuery.data;
  const items = data?.items ?? [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          {strings.discovery.searchTitle}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-secondary sm:text-base">
          {strings.discovery.searchSubtitle}
        </p>

        <form
          onSubmit={handleSubmit}
          className="mt-6 grid gap-3 rounded-2xl border border-border bg-surface p-3 shadow-nk-sm md:grid-cols-[1.2fr_1fr_auto]"
        >
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label={strings.discovery.keywordLabel}
              placeholder={strings.discovery.keywordPlaceholder}
              value={keywordDraft}
              onChange={(event) => setKeywordDraft(event.target.value)}
              className="pl-9 text-base sm:text-sm"
            />
          </div>

          <LocationAutocomplete
            value={locationDraft}
            onChangeText={setLocationDraft}
            onSelect={(address) => {
              const label = `${address.city}, ${address.state}`;
              setLocationDraft(address.formattedAddress);
              patchFilters({
                lat: address.latitude,
                lng: address.longitude,
                locationLabel: label,
                sort: 'distance',
                page: 1,
              });
            }}
            onClear={() => {
              setLocationDraft('');
              patchFilters({
                lat: undefined,
                lng: undefined,
                locationLabel: '',
                radiusMiles: DEFAULT_RADIUS_MILES,
                sort: filters.sort === 'distance' ? 'relevance' : filters.sort,
                page: 1,
              });
            }}
          />

          <Button type="submit" size="lg" className="w-full md:w-auto">
            <Search className="h-4 w-4" aria-hidden="true" />
            {strings.discovery.quickSearchAction}
          </Button>
        </form>
      </div>

      <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block">
          <Card className="sticky top-24 p-5">
            <h2 className="mb-5 font-display text-lg font-semibold text-foreground">
              {strings.discovery.filtersTitle}
            </h2>
            <SearchFilters
              filters={filters}
              categories={categories}
              onChange={patchFilters}
              onReset={resetAllFilters}
            />
          </Card>
        </aside>

        <div className="min-w-0">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="sr-only">{strings.discovery.resultsHeading}</h2>
            <div aria-live="polite" className="flex items-center gap-2.5 text-sm text-secondary">
              {searchQuery.isLoading ? (
                <span>{strings.common.loading}</span>
              ) : (
                <span className="font-medium text-foreground">
                  {strings.discovery.resultsCount(data?.total ?? 0)}
                </span>
              )}
              {searchQuery.isFetching && !searchQuery.isLoading ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  {strings.discovery.resultsUpdating}
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
                <SheetTrigger asChild>
                  <Button type="button" variant="outline" size="sm" className="lg:hidden">
                    <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                    {strings.discovery.filtersButton(activeFilterCount)}
                  </Button>
                </SheetTrigger>
                <SheetContent className="overflow-y-auto">
                  <div className="flex flex-col gap-1">
                    <SheetTitle>{strings.discovery.filtersTitle}</SheetTitle>
                    <SheetDescription>{strings.discovery.searchSubtitle}</SheetDescription>
                  </div>
                  <div className="mt-2">
                    <SearchFilters
                      filters={filters}
                      categories={categories}
                      onChange={patchFilters}
                      onReset={() => {
                        resetAllFilters();
                        setMobileFiltersOpen(false);
                      }}
                      onDone={() => setMobileFiltersOpen(false)}
                    />
                  </div>
                </SheetContent>
              </Sheet>

              <Select
                value={filters.sort}
                onValueChange={(value) =>
                  patchFilters({ sort: value as BusinessSearchSort, page: 1 })
                }
              >
                <SelectTrigger className="h-9 pointer-coarse:h-11 w-[165px]" aria-label={strings.discovery.sortLabel}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="relevance">{strings.discovery.sortRelevance}</SelectItem>
                  {hasCoords ? (
                    <SelectItem value="distance">{strings.discovery.sortDistance}</SelectItem>
                  ) : null}
                  <SelectItem value="rating">{strings.discovery.sortRating}</SelectItem>
                  <SelectItem value="price">{strings.discovery.sortPrice}</SelectItem>
                  <SelectItem value="name">{strings.discovery.sortName}</SelectItem>
                  <SelectItem value="createdAt">{strings.discovery.sortNewest}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {chips.length > 0 ? (
            <div className="mb-5 flex flex-wrap items-center gap-2">
              {chips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onRemove}
                  aria-label={strings.discovery.removeFilter(chip.label)}
                  className="inline-flex items-center gap-1.5 pointer-coarse:min-h-11 rounded-full border border-brand/25 bg-brand-soft px-3 py-1 text-xs font-medium text-brand transition-colors hover:bg-brand/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <span>{chip.label}</span>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ))}
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex min-h-7 items-center rounded px-1 text-xs font-semibold text-secondary underline-offset-4 pointer-coarse:min-h-11 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                {strings.discovery.clearFilters}
              </button>
            </div>
          ) : null}

          {searchQuery.isLoading ? (
            <BusinessCardSkeletonGrid count={6} />
          ) : searchQuery.isError ? (
            <Alert variant="error" title={strings.discovery.errorSearchTitle}>
              <p>{strings.discovery.errorSearchText}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => void searchQuery.refetch()}
              >
                {strings.errorPages.tryAgain}
              </Button>
            </Alert>
          ) : items.length === 0 ? (
            <EmptyState
              icon={<Search className="h-6 w-6" aria-hidden="true" />}
              title={strings.discovery.emptySearchTitle}
              description={strings.discovery.emptySearchText}
              action={
                <Button type="button" variant="outline" onClick={resetAllFilters}>
                  {strings.discovery.clearFilters}
                </Button>
              }
            />
          ) : (
            <>
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((business) => (
                  <BusinessCard key={business.id} business={business} />
                ))}
              </div>

              {data && data.totalPages > 1 ? (
                <nav
                  aria-label={strings.discovery.searchTitle}
                  className="mt-10 flex items-center justify-center gap-3"
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={data.page <= 1}
                    onClick={() => patchFilters({ page: data.page - 1 })}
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
                    onClick={() => patchFilters({ page: data.page + 1 })}
                  >
                    {strings.discovery.nextPage}
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </nav>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
