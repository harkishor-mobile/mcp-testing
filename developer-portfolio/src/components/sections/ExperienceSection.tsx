import { ArrowRight, Briefcase, Calendar, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { TimelineTrack } from "@/components/ui/MotionPrimitives";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { EXPERIENCE_ITEMS } from "@/data/experience";

export function ExperienceSection() {
  return (
    <section
      id="experience"
      aria-labelledby="experience-heading"
      className="relative scroll-mt-24 border-t border-border-default py-20 sm:py-24 lg:py-28"
    >
      <Container className="space-y-14">
        <Reveal>
          <SectionHeading
            id="experience-heading"
            eyebrow="02 / Experience"
            title="Where I've built"
            accentWord="impact"
            tone="accent"
          />
        </Reveal>

        <TimelineTrack>
          <ol className="space-y-8">
            {EXPERIENCE_ITEMS.map((item, index) => (
              <li key={item.id} className="relative pl-10 sm:pl-14">
                <span
                  aria-hidden="true"
                  className="absolute top-8 left-0 flex size-6 items-center justify-center rounded-full border-2 border-accent bg-canvas shadow-[0_0_0_4px_var(--accent-subtle)] sm:left-[4px]"
                >
                  <span className="size-2 rounded-full bg-accent-text dark:bg-accent" />
                </span>

                <Reveal delay={index * 0.08}>
                  <Card
                    interactive
                    className="group relative overflow-hidden p-6 sm:p-8 lg:p-10"
                  >
                    <div
                      aria-hidden="true"
                      className="gradient-hairline absolute inset-x-0 top-0 h-[3px] opacity-80 transition-opacity duration-300 group-hover:opacity-100"
                    />

                    <div className="grid gap-8 lg:grid-cols-12">
                      <div className="space-y-4 lg:col-span-4">
                        <div className="inline-flex items-center gap-2 rounded-full border border-accent-text/20 bg-accent-subtle px-3 py-1 font-mono text-xs font-medium text-accent-text">
                          <Calendar className="size-3.5" aria-hidden="true" />
                          <span>{item.timeframe}</span>
                        </div>

                        <div className="space-y-1.5">
                          <h3 className="font-display text-2xl leading-[1.15] font-bold tracking-[-0.025em] text-ink">
                            {item.role}
                          </h3>
                          <p className="inline-flex items-center gap-2 text-sm font-semibold text-coral-text">
                            <Briefcase className="size-4" aria-hidden="true" />
                            <span>{item.company}</span>
                          </p>
                        </div>

                        {item.location ? (
                          <p className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-muted">
                            <MapPin className="size-3.5" aria-hidden="true" />
                            <span>{item.location}</span>
                          </p>
                        ) : null}
                      </div>

                      <div className="space-y-6 lg:col-span-8 lg:border-l lg:border-border-default lg:pl-8">
                        <ul className="space-y-3">
                          {item.highlights.map((highlight) => (
                            <li
                              key={highlight}
                              className="flex items-start gap-3 text-[0.95rem] leading-[1.65] text-ink-secondary sm:text-base"
                            >
                              <ArrowRight
                                className="mt-1 size-4 shrink-0 text-accent-text"
                                aria-hidden="true"
                              />
                              <span>{highlight}</span>
                            </li>
                          ))}
                        </ul>

                        <div className="flex flex-wrap gap-2 border-t border-border-default pt-5">
                          {item.technologies.map((tech, techIndex) => (
                            <Badge
                              key={tech}
                              variant={
                                techIndex % 3 === 0
                                  ? "accent"
                                  : techIndex % 3 === 1
                                    ? "coral"
                                    : "lavender"
                              }
                            >
                              {tech}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    </div>
                  </Card>
                </Reveal>
              </li>
            ))}
          </ol>
        </TimelineTrack>
      </Container>
    </section>
  );
}
