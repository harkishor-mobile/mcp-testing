import { Card } from '@/components/ui/card';
import { strings } from '@/config/strings';

export interface PolicySection {
  readonly heading: string;
  readonly body: string;
}

export function PolicyPage({
  title,
  intro,
  sections,
}: {
  title: string;
  intro: string;
  sections: readonly PolicySection[];
}) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-wider text-brand">
        {strings.policies.lastUpdated}
      </p>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
        {title}
      </h1>
      <p className="mt-4 text-base leading-relaxed text-secondary">{intro}</p>
      <div className="mt-8 flex flex-col gap-5">
        {sections.map((section) => (
          <Card key={section.heading} className="p-6">
            <h2 className="font-display text-xl font-semibold text-foreground">
              {section.heading}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-secondary">{section.body}</p>
          </Card>
        ))}
      </div>
    </article>
  );
}
