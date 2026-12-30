import { Wrench } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { TOOL_CATEGORIES } from "@/data/tools";

export function ToolsSection() {
  return (
    <section
      id="tools"
      aria-labelledby="tools-heading"
      className="scroll-mt-20 border-t border-border-default py-16 sm:py-20 lg:py-24"
    >
      <Container className="space-y-10">
        <Reveal>
          <SectionHeading
            id="tools-heading"
            eyebrow="06 / Tools"
            title="Development Tools & Technologies"
          />
        </Reveal>

        <div className="grid gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
          {TOOL_CATEGORIES.map((category, index) => (
            <Reveal key={category.id} delay={index * 0.06} className="h-full">
              <Card className="flex h-full flex-col gap-4 bg-surface">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border-default bg-subtle text-ink-secondary">
                    <Wrench className="size-4" aria-hidden="true" />
                  </span>
                  <h3 className="text-[1.125rem] leading-[1.35] font-semibold tracking-[-0.01em] text-ink">
                    {category.name}
                  </h3>
                </div>

                <div className="flex flex-wrap gap-2">
                  {category.tools.map((tool) => (
                    <Badge key={tool}>{tool}</Badge>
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
