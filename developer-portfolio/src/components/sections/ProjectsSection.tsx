import { Code2, ExternalLink, FolderKanban } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { SafeImage } from "@/components/ui/SafeImage";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { PROJECT_ITEMS } from "@/data/projects";
import { isPlaceholderValue } from "@/lib/utils";

export function ProjectsSection() {
  return (
    <section
      id="projects"
      aria-labelledby="projects-heading"
      className="scroll-mt-20 border-t border-border-default py-16 sm:py-20 lg:py-24"
    >
      <Container className="space-y-10">
        <Reveal>
          <SectionHeading
            id="projects-heading"
            eyebrow="04 / Projects"
            title="Projects Showcase"
          />
        </Reveal>

        <div className="grid gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
          {PROJECT_ITEMS.map((project, index) => {
            const hasImage =
              Boolean(project.imagePath) &&
              !isPlaceholderValue(project.imagePath);
            const hasDemo =
              Boolean(project.liveDemoUrl) &&
              !isPlaceholderValue(project.liveDemoUrl);
            const hasRepo =
              Boolean(project.repoUrl) && !isPlaceholderValue(project.repoUrl);

            return (
              <Reveal key={project.id} delay={index * 0.06} className="h-full">
                <Card
                  interactive
                  className="flex h-full flex-col gap-5 overflow-hidden p-5"
                >
                  <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-border-default bg-subtle">
                    {hasImage && project.imagePath ? (
                      <SafeImage
                        src={project.imagePath}
                        alt={project.title}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover"
                        fallback={
                          <div
                            className="flex h-full w-full flex-col items-center justify-center gap-2 text-ink-secondary"
                            aria-label={`${project.title} preview unavailable`}
                          >
                            <FolderKanban className="size-6" aria-hidden="true" />
                            <span className="font-mono text-xs">
                              {project.title}
                            </span>
                          </div>
                        }
                      />
                    ) : (
                      <div
                        className="flex h-full w-full flex-col items-center justify-center gap-2 text-ink-secondary"
                        aria-label="Project preview placeholder"
                      >
                        <FolderKanban className="size-6" aria-hidden="true" />
                        <span className="font-mono text-xs">
                          [PROJECT_IMAGE_PATH]
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-[1.125rem] leading-[1.35] font-semibold tracking-[-0.01em] text-ink">
                        {project.title}
                      </h3>
                      {project.featured ? (
                        <Badge variant="violet" className="shrink-0">
                          Featured
                        </Badge>
                      ) : null}
                    </div>

                    <p className="text-[0.9375rem] leading-[1.6] text-ink-secondary">
                      {project.summary}
                    </p>

                    <div className="flex flex-wrap gap-2">
                      {project.technologies.map((tech) => (
                        <Badge key={tech}>{tech}</Badge>
                      ))}
                    </div>
                  </div>

                  <div className="mt-auto flex flex-wrap gap-2 border-t border-border-default pt-4">
                    {hasDemo && project.liveDemoUrl ? (
                      <a
                        href={project.liveDemoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonClasses("primary", "sm")}
                      >
                        <ExternalLink className="size-3.5" aria-hidden="true" />
                        <span>Live Demo</span>
                      </a>
                    ) : (
                      <span
                        aria-disabled="true"
                        className={buttonClasses(
                          "secondary",
                          "sm",
                          "cursor-not-allowed opacity-60",
                        )}
                      >
                        <ExternalLink className="size-3.5" aria-hidden="true" />
                        <span>Live Demo</span>
                      </span>
                    )}

                    {hasRepo && project.repoUrl ? (
                      <a
                        href={project.repoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonClasses("secondary", "sm")}
                      >
                        <Code2 className="size-3.5" aria-hidden="true" />
                        <span>Source Code</span>
                      </a>
                    ) : (
                      <span
                        aria-disabled="true"
                        className={buttonClasses(
                          "secondary",
                          "sm",
                          "cursor-not-allowed opacity-60",
                        )}
                      >
                        <Code2 className="size-3.5" aria-hidden="true" />
                        <span>Source Code</span>
                      </span>
                    )}
                  </div>
                </Card>
              </Reveal>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
