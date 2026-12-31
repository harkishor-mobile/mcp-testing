import { ArrowRight, MapPin, ShieldCheck, Sparkles, Star } from 'lucide-react';
import { DesignSystemPreview } from '@/components/home/design-system-preview';
import { AppLink } from '@/components/layout/app-link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { siteConfig } from '@/config/site';
import { routes } from '@/lib/routes';

const highlights = [
  {
    icon: MapPin,
    title: 'Curated in Greater Austin',
    description: 'Verified beauty salons, spas, barbershops, and wellness studios near you.',
  },
  {
    icon: Star,
    title: 'Transparent Comparison',
    description: 'Clear USD pricing, durations, cancellation windows, and real verified reviews.',
  },
  {
    icon: ShieldCheck,
    title: 'Protected Checkout',
    description: 'Backend-calculated totals and secure Stripe TEST-mode checkout during development.',
  },
] as const;

export default function HomePage() {
  return (
    <>
      <section className="nk-hero-backdrop relative overflow-hidden border-b border-border/70">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
          <div className="nk-animate-fade-up max-w-3xl">
            <Badge variant="accent" className="mb-5 px-3 py-1">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {siteConfig.market}
            </Badge>
            <h1 className="font-display text-4xl font-semibold leading-[1.1] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Discover, compare &amp; book local beauty and wellness.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-secondary sm:text-lg">
              Thoughtfully vetted salons, skincare studios, massage therapists, and wellness
              professionals across Austin — with clear scheduling in{' '}
              <span className="font-medium text-foreground">{siteConfig.timezone}</span> and
              upfront USD pricing.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button size="lg" asChild>
                <AppLink href={routes.search}>
                  Explore Studios
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </AppLink>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <AppLink href={routes.auth.register}>List Your Studio</AppLink>
              </Button>
            </div>
          </div>

          <div className="mt-14 grid gap-4 sm:grid-cols-3">
            {highlights.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="rounded-2xl border border-border/80 bg-surface/85 p-5 shadow-nk-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-nk-md"
              >
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="text-sm font-semibold text-foreground">{title}</h2>
                <p className="mt-1 text-sm leading-relaxed text-secondary">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <DesignSystemPreview />
    </>
  );
}
