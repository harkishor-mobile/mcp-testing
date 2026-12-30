import { Code2, Server, Wrench } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { StaggerGroup, StaggerItem } from "@/components/ui/MotionPrimitives";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { SKILL_CATEGORIES } from "@/data/skills";

const CATEGORY_THEMES = [
  {
    icon: Code2,
    iconBg: "bg-accent-subtle text-accent-text border-accent-text/25",
    indexColor: "text-accent-text",
    chipHover:
      "hover:border-accent-text/50 hover:bg-accent-subtle hover:text-accent-text",
    glow: "bg-accent/10",
  },
  {
    icon: Server,
    iconBg: "bg-coral-subtle text-coral-text border-coral-text/25",
    indexColor: "text-coral-text",
    chipHover:
      "hover:border-coral-text/50 hover:bg-coral-subtle hover:text-coral-text",
    glow: "bg-coral/10",
  },
  {
    icon: Wrench,
    iconBg: "bg-lavender-subtle text-lavender-text border-lavender-text/25",
    indexColor: "text-lavender-text",
    chipHover:
      "hover:border-lavender-text/50 hover:bg-lavender-subtle hover:text-lavender-text",
    glow: "bg-lavender/10",
  },
] as const;

export function SkillsSection() {
  return (
    <section
      id="skills"
      aria-labelledby="skills-heading"
      className="relative scroll-mt-24 border-t border-border-default bg-surface/60 py-20 sm:py-24 lg:py-28"
    >
      <Container className="space-y-14">
        <Reveal>
          <SectionHeading
            id="skills-heading"
            eyebrow="03 / Skills"
            title="Technical stack built for"
            accentWord="scale"
            tone="lavender"
          />
        </Reveal>

        <StaggerGroup className="grid gap-5 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {SKILL_CATEGORIES.map((category, index) => {
            const theme =
              CATEGORY_THEMES[index % CATEGORY_THEMES.length] ??
              CATEGORY_THEMES[0];
            const Icon = theme.icon;

            return (
              <StaggerItem key={category.id} className="h-full">
                <Card
                  interactive
                  className="group relative flex h-full flex-col gap-6 overflow-hidden p-7"
                >
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute -top-14 -right-14 size-36 rounded-full opacity-0 blur-3xl transition-opacity duration-500 group-hover:opacity-100 ${theme.glow}`}
                  />

                  <div className="relative flex items-start justify-between gap-4">
                    <span
                      className={`flex size-12 items-center justify-center rounded-2xl border transition-transform duration-300 group-hover:scale-105 ${theme.iconBg}`}
                    >
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <span
                      className={`font-mono text-xs font-semibold ${theme.indexColor}`}
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>

                  <div className="relative space-y-2">
                    <h3 className="font-display text-xl font-bold tracking-[-0.02em] text-ink">
                      {category.name}
                    </h3>
                    {category.description ? (
                      <p className="text-sm leading-[1.6] text-ink-secondary">
                        {category.description}
                      </p>
                    ) : null}
                  </div>

                  <ul className="relative mt-auto flex flex-wrap gap-2 pt-2">
                    {category.skills.map((skill) => (
                      <li key={skill}>
                        <span
                          className={`inline-flex items-center rounded-xl border border-border-default bg-surface px-3 py-1.5 font-mono text-xs font-medium text-ink transition-colors duration-200 ${theme.chipHover}`}
                        >
                          {skill}
                        </span>
                      </li>
                    ))}
                  </ul>
                </Card>
              </StaggerItem>
            );
          })}
        </StaggerGroup>
      </Container>
    </section>
  );
}
