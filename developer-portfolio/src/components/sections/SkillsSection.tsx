import { Code2, Server, Wrench } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { StaggerGroup, StaggerItem } from "@/components/ui/MotionPrimitives";
import { Reveal } from "@/components/ui/Reveal";
import { TiltCard3D, type AccentTone } from "@/components/ui/Scene3D";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { SKILL_CATEGORIES } from "@/data/skills";

const CATEGORY_THEMES: readonly {
  icon: typeof Code2;
  tone: AccentTone;
  iconBg: string;
  indexColor: string;
  chipHover: string;
}[] = [
  {
    icon: Code2,
    tone: "mint",
    iconBg: "bg-accent-subtle text-accent-text border-accent-text/25",
    indexColor: "text-accent-text",
    chipHover:
      "hover:border-accent-text/55 hover:bg-accent-subtle hover:text-accent-text",
  },
  {
    icon: Server,
    tone: "coral",
    iconBg: "bg-coral-subtle text-coral-text border-coral-text/25",
    indexColor: "text-coral-text",
    chipHover:
      "hover:border-coral-text/55 hover:bg-coral-subtle hover:text-coral-text",
  },
  {
    icon: Wrench,
    tone: "lavender",
    iconBg: "bg-lavender-subtle text-lavender-text border-lavender-text/25",
    indexColor: "text-lavender-text",
    chipHover:
      "hover:border-lavender-text/55 hover:bg-lavender-subtle hover:text-lavender-text",
  },
];

export function SkillsSection() {
  return (
    <section
      id="skills"
      aria-labelledby="skills-heading"
      className="relative scroll-mt-24 border-t border-border-default bg-surface/60 py-20 sm:py-24 lg:py-28"
    >
      <div
        aria-hidden="true"
        className="iso-grid-floor pointer-events-none absolute inset-0 -z-10 opacity-30 [mask-image:linear-gradient(to_bottom,transparent,black_25%,black_75%,transparent)]"
      />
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

        <StaggerGroup className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {SKILL_CATEGORIES.map((category, index) => {
            const theme =
              CATEGORY_THEMES[index % CATEGORY_THEMES.length] ??
              CATEGORY_THEMES[0]!;
            const Icon = theme.icon;

            return (
              <StaggerItem key={category.id} className="h-full">
                <TiltCard3D
                  tone={theme.tone}
                  maxTilt={9}
                  innerClassName="p-7"
                >
                  <div className="flex items-start justify-between gap-4">
                    <span
                      className={`slab-3d flex size-12 items-center justify-center rounded-2xl border transition-transform duration-300 group-hover:scale-105 ${theme.iconBg}`}
                    >
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <span
                      className={`font-mono text-xs font-semibold ${theme.indexColor}`}
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>

                  <div className="mt-6 space-y-2">
                    <h3 className="font-display text-xl font-bold tracking-[-0.02em] text-ink">
                      {category.name}
                    </h3>
                    {category.description ? (
                      <p className="text-sm leading-[1.6] text-ink-secondary">
                        {category.description}
                      </p>
                    ) : null}
                  </div>

                  <ul className="mt-auto flex flex-wrap gap-2 pt-6">
                    {category.skills.map((skill) => (
                      <li key={skill}>
                        <span
                          className={`inline-flex items-center rounded-xl border border-border-default bg-surface px-3 py-1.5 font-mono text-xs font-medium text-ink transition-[transform,border-color,background-color,color] duration-200 hover:-translate-y-0.5 ${theme.chipHover}`}
                        >
                          {skill}
                        </span>
                      </li>
                    ))}
                  </ul>
                </TiltCard3D>
              </StaggerItem>
            );
          })}
        </StaggerGroup>
      </Container>
    </section>
  );
}
