import { Award, BadgeCheck, ExternalLink, Trophy } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { StaggerGroup, StaggerItem } from "@/components/ui/MotionPrimitives";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ACHIEVEMENT_ITEMS } from "@/data/achievements";
import { isPlaceholderValue } from "@/lib/utils";

const ACHIEVEMENT_THEMES = [
  {
    icon: Trophy,
    badge: "bg-accent-subtle text-accent-text border-accent-text/25",
    year: "text-accent-text/30",
    issuer: "text-accent-text",
  },
  {
    icon: BadgeCheck,
    badge: "bg-lavender-subtle text-lavender-text border-lavender-text/25",
    year: "text-lavender-text/30",
    issuer: "text-lavender-text",
  },
  {
    icon: Award,
    badge: "bg-coral-subtle text-coral-text border-coral-text/25",
    year: "text-coral-text/30",
    issuer: "text-coral-text",
  },
] as const;

export function AchievementsSection() {
  return (
    <section
      id="achievements"
      aria-labelledby="achievements-heading"
      className="relative scroll-mt-24 border-t border-border-default bg-surface/60 py-20 sm:py-24 lg:py-28"
    >
      <Container className="space-y-14">
        <Reveal>
          <SectionHeading
            id="achievements-heading"
            eyebrow="05 / Achievements"
            title="Milestones &"
            accentWord="recognition"
            tone="lavender"
          />
        </Reveal>

        <StaggerGroup className="grid gap-5 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {ACHIEVEMENT_ITEMS.map((item, index) => {
            const hasUrl = Boolean(item.url) && !isPlaceholderValue(item.url);
            const theme =
              ACHIEVEMENT_THEMES[index % ACHIEVEMENT_THEMES.length] ??
              ACHIEVEMENT_THEMES[0];
            const Icon = theme.icon;

            return (
              <StaggerItem key={item.id} className="h-full">
                <Card
                  interactive
                  className="group relative flex h-full flex-col gap-5 overflow-hidden p-7"
                >
                  <div className="flex items-start justify-between gap-4">
                    <span
                      className={`flex size-12 shrink-0 items-center justify-center rounded-2xl border transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3 ${theme.badge}`}
                    >
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <span
                      className={`font-display text-4xl leading-none font-bold tracking-[-0.04em] ${theme.year}`}
                    >
                      {item.date}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col gap-2">
                    <h3 className="font-display text-xl leading-[1.2] font-bold tracking-[-0.02em] text-ink">
                      {item.title}
                    </h3>
                    <p
                      className={`font-mono text-xs font-medium tracking-[0.04em] uppercase ${theme.issuer}`}
                    >
                      {item.issuer}
                    </p>
                    <p className="pt-1 text-[0.9375rem] leading-[1.65] text-ink-secondary">
                      {item.summary}
                    </p>
                  </div>

                  {hasUrl && item.url ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-auto inline-flex items-center gap-1.5 rounded-full text-sm font-semibold text-accent-text transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                    >
                      <span>View Verification</span>
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </a>
                  ) : null}
                </Card>
              </StaggerItem>
            );
          })}
        </StaggerGroup>
      </Container>
    </section>
  );
}
