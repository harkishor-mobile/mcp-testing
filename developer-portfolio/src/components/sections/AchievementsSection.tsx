import { Award, Calendar, ExternalLink } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ACHIEVEMENT_ITEMS } from "@/data/achievements";
import { isPlaceholderValue } from "@/lib/utils";

export function AchievementsSection() {
  return (
    <section
      id="achievements"
      aria-labelledby="achievements-heading"
      className="scroll-mt-20 border-t border-border-default py-16 sm:py-20 lg:py-24"
    >
      <Container className="space-y-10">
        <Reveal>
          <SectionHeading
            id="achievements-heading"
            eyebrow="05 / Achievements"
            title="Achievements"
          />
        </Reveal>

        <div className="grid gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
          {ACHIEVEMENT_ITEMS.map((item, index) => {
            const hasUrl =
              Boolean(item.url) && !isPlaceholderValue(item.url);

            return (
              <Reveal key={item.id} delay={index * 0.06} className="h-full">
                <Card interactive className="flex h-full flex-col gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border-default bg-violet-subtle text-violet-text">
                      <Award className="size-5" aria-hidden="true" />
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-muted">
                      <Calendar className="size-3.5" aria-hidden="true" />
                      <span>{item.date}</span>
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col gap-2">
                    <h3 className="text-[1.125rem] leading-[1.35] font-semibold tracking-[-0.01em] text-ink">
                      {item.title}
                    </h3>
                    <p className="text-sm font-medium text-ink-secondary">
                      {item.issuer}
                    </p>
                    <p className="text-[0.9375rem] leading-[1.6] text-ink-secondary">
                      {item.summary}
                    </p>
                  </div>

                  {hasUrl && item.url ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-auto inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-accent-text transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                    >
                      <span>View Verification</span>
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </a>
                  ) : null}
                </Card>
              </Reveal>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
