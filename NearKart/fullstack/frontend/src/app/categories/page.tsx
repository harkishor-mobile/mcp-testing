import type { Metadata } from 'next';
import { CategoriesBrowser } from '@/components/discovery/categories-browser';
import { strings } from '@/config/strings';
import { fetchServerCategories } from '@/lib/api/discovery';

export const revalidate = 300;

export const metadata: Metadata = {
  title: strings.meta.categories,
  description: strings.discovery.categoriesHeroText,
};

export default async function CategoriesPage() {
  const initialCategories = await fetchServerCategories();

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mb-10 max-w-2xl">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          {strings.discovery.categoriesHeroTitle}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-secondary">
          {strings.discovery.categoriesHeroText}
        </p>
      </div>

      <CategoriesBrowser initialCategories={initialCategories} headingLevel="h2" />
    </div>
  );
}
