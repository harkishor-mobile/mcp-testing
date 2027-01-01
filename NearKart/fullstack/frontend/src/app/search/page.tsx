import type { Metadata } from 'next';
import * as React from 'react';
import { BusinessCardSkeletonGrid } from '@/components/discovery/business-card-skeleton';
import { SearchExperience } from '@/components/discovery/search-experience';
import { strings } from '@/config/strings';
import { fetchServerCategories } from '@/lib/api/discovery';

export const revalidate = 60;

export const metadata: Metadata = {
  title: strings.meta.search,
  description: strings.discovery.searchSubtitle,
};

export default async function SearchPage() {
  const initialCategories = await fetchServerCategories();

  return (
    <React.Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <BusinessCardSkeletonGrid count={6} />
        </div>
      }
    >
      <SearchExperience initialCategories={initialCategories} />
    </React.Suspense>
  );
}
