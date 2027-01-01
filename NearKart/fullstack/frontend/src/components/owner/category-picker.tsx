'use client';

import { useQuery } from '@tanstack/react-query';
import { LoadError } from '@/components/dashboard/load-error';
import { Skeleton } from '@/components/ui/skeleton';
import { strings } from '@/config/strings';
import { discoveryApi } from '@/lib/api/discovery';
import { cn } from '@/lib/cn';

const MAX_CATEGORIES = 5;

export function CategoryPicker({
  selectedIds,
  onChange,
}: {
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}) {
  const query = useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => discoveryApi.listCategories(signal),
    staleTime: 5 * 60 * 1000,
  });

  return (
    <fieldset className="sm:col-span-2">
      <legend className="text-sm font-medium text-foreground">{strings.owner.categoriesLabel}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {query.isPending ? (
          <Skeleton className="h-11 w-full rounded-xl" aria-busy="true" />
        ) : query.isError ? (
          <LoadError
            title={strings.owner.categoriesLoadError}
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        ) : (
          query.data.map((category) => {
            const active = selectedIds.includes(category.id);
            return (
              <button
                key={category.id}
                type="button"
                aria-pressed={active}
                disabled={!active && selectedIds.length >= MAX_CATEGORIES}
                onClick={() =>
                  onChange(
                    active
                      ? selectedIds.filter((id) => id !== category.id)
                      : [...selectedIds, category.id],
                  )
                }
                className={cn(
                  'min-h-9 pointer-coarse:min-h-11 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-50 pointer-coarse:min-h-11',
                  active
                    ? 'border-brand bg-brand text-brand-foreground'
                    : 'border-border bg-surface text-secondary hover:border-brand/40',
                )}
              >
                {category.name}
              </button>
            );
          })
        )}
      </div>
    </fieldset>
  );
}
