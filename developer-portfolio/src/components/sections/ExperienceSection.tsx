import { Briefcase, Calendar, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { EXPERIENCE_ITEMS } from "@/data/experience";

export function ExperienceSection() {
  return (
    <section
      id="experience"
      aria-labelledby="experience-heading"
      className="scroll-mt-20 border-t border-border-default py-16 sm:py-20 lg:py-24"
    >
      <Container className="space-y-10">
        <Reveal>
          <SectionHeading
            id="experience-heading"
            eyebrow="02 / Experience"
            title="Professional Experience"
          />
        </Reveal>

        <ol className="relative space-y-6 border-l border-border-default pl-6 sm:pl-8">
          {EXPERIENCE_ITEMS.map((item, index) => (
            <li key={item.id} className="relative">
              <span
                className="absolute top-6 -left-[31px] flex size-3.5 items-center justify-center rounded-full border-2 border-accent bg-canvas sm:-left-[39px]"
                aria-hidden="true"
              />
              <Reveal delay={index * 0.06}>
                <Card interactive className="space-y-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <h3 className="text-[1.125rem] leading-[1.35] font-semibold tracking-[-0.01em] text-ink sm:text-[1.25rem]">
                        {item.role}
                      </h3>
                      <p className="inline-flex items-center gap-2 text-sm font-medium text-ink-secondary">
                        <Briefcase className="size-4 text-accent-text" aria-hidden="true" />
                        <span>{item.company}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono text-ink-muted sm:flex-col sm:items-end">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="size-3.5" aria-hidden="true" />
                        <span>{item.timeframe}</span>
                      </span>
                      {item.location ? (
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="size-3.5" aria-hidden="true" />
                          <span>{item.location}</span>
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <ul className="list-disc space-y-2 pl-5 text-[0.9375rem] leading-[1.6] text-ink-secondary sm:text-base">
                    {item.highlights.map((highlight) => (
                      <li key={highlight} className="max-w-prose">
                        {highlight}
                      </li>
                    ))}
                  </ul>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {item.technologies.map((tech) => (
                      <Badge key={tech}>{tech}</Badge>
                    ))}
                  </div>
                </Card>
              </Reveal>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
