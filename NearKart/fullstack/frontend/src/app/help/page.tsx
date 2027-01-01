import { ArrowRight, LifeBuoy } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { strings } from '@/config/strings';
import { routes } from '@/lib/routes';

export const metadata: Metadata = {
  title: strings.meta.help,
  description: strings.help.subtitle,
};

/** The page every "Need help?" link in our emails opens (`FRONTEND_URL/help` in the backend). */
export default function HelpPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="max-w-3xl">
        <Badge variant="accent" className="mb-4 px-3 py-1">
          <LifeBuoy className="h-3.5 w-3.5" aria-hidden="true" />
          {strings.help.badge}
        </Badge>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-5xl">
          {strings.help.title}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-secondary sm:text-lg">
          {strings.help.subtitle}
        </p>
      </div>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {strings.help.topics.map((topic) => (
          <Card key={topic.title} className="flex flex-col p-6">
            <h2 className="font-display text-lg font-semibold text-foreground">{topic.title}</h2>
            <p className="mt-2 flex-1 text-sm leading-relaxed text-secondary">{topic.text}</p>
            <Link
              href={topic.href}
              className="mt-4 inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-semibold text-brand hover:text-brand-hover"
            >
              {topic.linkLabel}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Card>
        ))}
      </div>

      <section className="mt-12">
        <h2 className="font-display text-2xl font-semibold text-foreground">
          {strings.help.moreTitle}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-secondary">{strings.help.moreText}</p>
        <Button variant="outline" className="mt-5" asChild>
          <Link href={routes.howItWorks}>{strings.help.moreLink}</Link>
        </Button>
      </section>
    </div>
  );
}
