import { ArrowRight, CalendarCheck, MapPin, Search, ShieldCheck, Sparkles, Star } from 'lucide-react';
import Link from 'next/link';
import { CategoriesBrowser } from '@/components/discovery/categories-browser';
import { HomeOwnerCta, HomeSearchBar } from '@/components/home/home-discovery';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { siteConfig } from '@/config/site';
import { strings } from '@/config/strings';
import { fetchServerCategories } from '@/lib/api/discovery';
import { routes } from '@/lib/routes';

export const revalidate = 300;

const highlights = [
  {
    icon: MapPin,
    tone: 'bg-brand-soft text-brand',
    title: strings.home.curatedTitle,
    description: strings.home.curatedText,
  },
  {
    icon: Star,
    tone: 'bg-accent-soft text-accent-strong',
    title: strings.home.comparisonTitle,
    description: strings.home.comparisonText,
  },
  {
    icon: ShieldCheck,
    tone: 'bg-info-soft text-info',
    title: strings.home.checkoutTitle,
    description: strings.home.checkoutText,
  },
] as const;

const steps = [
  { icon: Search, title: strings.discovery.step1Title, text: strings.discovery.step1Text },
  { icon: CalendarCheck, title: strings.discovery.step2Title, text: strings.discovery.step2Text },
  { icon: ShieldCheck, title: strings.discovery.step3Title, text: strings.discovery.step3Text },
] as const;

export default async function HomePage() {
  const initialCategories = await fetchServerCategories();

  return (
    <>
      <section className="nk-hero-backdrop relative overflow-hidden border-b border-border/70">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="nk-stagger max-w-3xl">
            <Badge variant="accent" className="mb-5 px-3 py-1">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {siteConfig.market}
            </Badge>
            <h1 className="font-display text-4xl font-semibold leading-[1.1] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              {strings.home.title}{' '}
              <span className="nk-text-gradient">{strings.home.titleHighlight}</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-secondary sm:text-lg">
              {strings.home.intro}
            </p>
            <HomeSearchBar />
          </div>

          <div className="nk-stagger mt-14 grid gap-4 sm:grid-cols-3">
            {highlights.map(({ icon: Icon, tone, title, description }) => (
              <div
                key={title}
                className="rounded-2xl nk-lift border border-border bg-surface p-5 shadow-nk-sm"
              >
                <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="text-sm font-semibold text-foreground">{title}</h2>
                <p className="mt-1 text-sm leading-relaxed text-secondary">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="nk-reveal mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-foreground">
              {strings.discovery.browseCategoriesTitle}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-secondary sm:text-base">
              {strings.discovery.browseCategoriesSubtitle}
            </p>
          </div>
          <Button variant="outline" asChild>
            <Link href={routes.categories}>
              {strings.discovery.viewAllCategories}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <CategoriesBrowser initialCategories={initialCategories} limit={6} />
      </section>

      <section className="border-y border-border/70 bg-surface-muted/40 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-semibold tracking-tight text-foreground">
              {strings.discovery.stepsTitle}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-secondary sm:text-base">
              {strings.discovery.stepsSubtitle}
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {steps.map(({ icon: Icon, title, text }, index) => (
              <Card key={title} className="nk-reveal p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent-strong">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="font-display text-3xl font-semibold text-brand" aria-hidden="true">
                    {index + 1}
                  </span>
                </div>
                <h3 className="font-display text-lg font-semibold text-foreground">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-secondary">{text}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <div className="nk-reveal pt-16 sm:pt-20">
        <HomeOwnerCta />
      </div>
    </>
  );
}
