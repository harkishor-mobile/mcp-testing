import { Layers } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { SKILL_CATEGORIES } from "@/data/skills";

export function SkillsSection() {
  return (
    <section
      id="skills"
      aria-labelledby="skills-heading"
      className="scroll-mt-20 border-t border-border-default py-16 sm:py-20 lg:py-24"
    >
      <Container className="space-y-10">
        <Reveal>
          <SectionHeading
            id="skills-heading"
            eyebrow="03 / Skills"
            title="Technical Skills"
          />
        </Reveal>

        <div className="grid gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
          {SKILL_CATEGORIES.map((category, index) => (
            <Reveal key={category.id} delay={index * 0.06} className="h-full">
              <Card interactive className="flex h-full flex-col gap-4">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border-default bg-subtle text-accent-text">
                    <Layers className="size-4" aria-hidden="true" />
                  </span>
                  <h3 className="text-[1.125rem] leading-[1.35] font-semibold tracking-[-0.01em] text-ink">
                    {category.name}
                  </h3>
                </div>

                {category.description ? (
                  <p className="text-sm leading-[1.6] text-ink-secondary">
                    {category.description}
                  </p>
                ) : null}

                <div className="flex flex-wrap gap-2">
                  {category.skills.map((skill) => (
                    <Badge key={skill}>{skill}</Badge>
                  ))}
                </div>
              </Card>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  );
}
