import { ArrowRight, Sparkles } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { strings } from '@/config/strings';
import { routes } from '@/lib/routes';

export const metadata: Metadata = {
  title: strings.meta.howItWorks,
  description: strings.howItWorks.subtitle,
};

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="max-w-3xl">
        <Badge variant="accent" className="mb-4 px-3 py-1">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          {strings.howItWorks.badge}
        </Badge>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-5xl">
          {strings.howItWorks.title}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-secondary sm:text-lg">
          {strings.howItWorks.subtitle}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button size="lg" asChild>
            <Link href={routes.search}>
              {strings.howItWorks.ctaExplore}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link href={routes.auth.registerBusiness}>{strings.howItWorks.ctaListStudio}</Link>
          </Button>
        </div>
      </div>

      <section className="mt-16">
        <h2 className="font-display text-2xl font-semibold text-foreground sm:text-3xl">
          {strings.howItWorks.customerHeading}
        </h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          {strings.howItWorks.customerSteps.map((step) => (
            <Card key={step.title} className="p-6">
              <h3 className="font-display text-lg font-semibold text-foreground">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-secondary">{step.text}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="mt-16">
        <h2 className="font-display text-2xl font-semibold text-foreground sm:text-3xl">
          {strings.howItWorks.ownerHeading}
        </h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          {strings.howItWorks.ownerSteps.map((step) => (
            <Card key={step.title} className="p-6">
              <h3 className="font-display text-lg font-semibold text-foreground">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-secondary">{step.text}</p>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
