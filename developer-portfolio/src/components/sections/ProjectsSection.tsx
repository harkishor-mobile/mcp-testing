import { ArrowUpRight, Code2, ExternalLink, FolderKanban } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { StaggerGroup, StaggerItem } from "@/components/ui/MotionPrimitives";
import { Reveal } from "@/components/ui/Reveal";
import { SafeImage } from "@/components/ui/SafeImage";
import { TiltCard3D } from "@/components/ui/Scene3D";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { PROJECT_ITEMS } from "@/data/projects";
import { isPlaceholderValue } from "@/lib/utils";
import type { ProjectItem } from "@/types/portfolio";

function ProjectPreview({
  project,
  featured = false,
}: {
  project: ProjectItem;
  featured?: boolean;
}) {
  const hasImage =
    Boolean(project.imagePath) && !isPlaceholderValue(project.imagePath);

  const fallback = (
    <div
      className="dot-grid flex h-full w-full flex-col items-center justify-center gap-3 bg-surface p-6 text-center text-ink-secondary"
      aria-label={`${project.title} preview unavailable`}
    >
      <span className="flex size-12 items-center justify-center rounded-2xl border border-border-default bg-card">
        <FolderKanban className="size-6 text-accent-text" aria-hidden="true" />
      </span>
      <span className="font-mono text-xs">{project.title}</span>
    </div>
  );

  return (
    <div
      className={
        featured
          ? "relative aspect-[16/10] h-full min-h-[260px] w-full overflow-hidden rounded-2xl border border-border-strong bg-subtle lg:aspect-auto lg:min-h-[380px]"
          : "relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-border-strong bg-subtle"
      }
    >
      {hasImage && project.imagePath ? (
        <SafeImage
          src={project.imagePath}
          alt={project.title}
          fill
          sizes={
            featured
              ? "(max-width: 1024px) 100vw, 58vw"
              : "(max-width: 768px) 100vw, 50vw"
          }
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          fallback={fallback}
        />
      ) : (
        fallback
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-canvas/50 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />
    </div>
  );
}

function ProjectActions({ project }: { project: ProjectItem }) {
  const hasDemo =
    Boolean(project.liveDemoUrl) && !isPlaceholderValue(project.liveDemoUrl);
  const hasRepo =
    Boolean(project.repoUrl) && !isPlaceholderValue(project.repoUrl);

  return (
    <div className="flex flex-wrap gap-2.5">
      {hasDemo && project.liveDemoUrl ? (
        <a
          href={project.liveDemoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClasses("primary", "sm", "slab-3d-mint")}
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
  );
}

export function ProjectsSection() {
  const featuredProject = PROJECT_ITEMS.find((item) => item.featured);
  const otherProjects = PROJECT_ITEMS.filter(
    (item) => item.id !== featuredProject?.id,
  );

  return (
    <section
      id="projects"
      aria-labelledby="projects-heading"
      className="relative scroll-mt-24 border-t border-border-default py-20 sm:py-24 lg:py-28"
    >
      <Container className="space-y-14">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <Reveal>
            <SectionHeading
              id="projects-heading"
              eyebrow="04 / Selected Work"
              title="Projects built to"
              accentWord="stand out"
              tone="coral"
            />
          </Reveal>
          <Reveal delay={0.1}>
            <span className="hud-bracket inline-flex bg-card px-3 py-1 font-mono text-xs font-medium text-ink-secondary">
              {String(PROJECT_ITEMS.length).padStart(2, "0")} Featured Builds
            </span>
          </Reveal>
        </div>

        <div className="space-y-8">
          {/* Featured full-width 3D showcase */}
          {featuredProject ? (
            <Reveal>
              <TiltCard3D
                tone="mint"
                maxTilt={5}
                innerClassName="overflow-hidden p-4 sm:p-6 lg:p-7"
              >
                <div
                  aria-hidden="true"
                  className="gradient-hairline absolute inset-x-0 top-0 h-[3px]"
                />
                <div className="grid items-stretch gap-6 lg:grid-cols-12 lg:gap-8">
                  <div className="lg:col-span-7">
                    <ProjectPreview project={featuredProject} featured />
                  </div>

                  <div className="flex flex-col justify-between gap-6 p-2 lg:col-span-5 lg:py-4">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <Badge variant="coral">Featured Project</Badge>
                        <span className="font-mono text-xs font-semibold text-ink-muted">
                          01
                        </span>
                      </div>

                      <h3 className="font-display text-2xl leading-[1.12] font-bold tracking-[-0.03em] text-ink sm:text-3xl">
                        {featuredProject.title}
                      </h3>

                      <p className="text-[0.95rem] leading-[1.7] text-ink-secondary">
                        {featuredProject.summary}
                      </p>

                      <div className="flex flex-wrap gap-2 pt-1">
                        {featuredProject.technologies.map((tech, idx) => (
                          <Badge
                            key={tech}
                            variant={idx === 0 ? "accent" : "neutral"}
                          >
                            {tech}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    <div className="border-t border-border-default pt-5">
                      <ProjectActions project={featuredProject} />
                    </div>
                  </div>
                </div>
              </TiltCard3D>
            </Reveal>
          ) : null}

          {/* Secondary projects 3D tilted 2-col grid */}
          {otherProjects.length > 0 ? (
            <StaggerGroup className="grid gap-7 md:grid-cols-2">
              {otherProjects.map((project, index) => (
                <StaggerItem key={project.id} className="h-full">
                  <TiltCard3D
                    tone={index % 2 === 0 ? "lavender" : "coral"}
                    maxTilt={7}
                    innerClassName="p-4 sm:p-6"
                  >
                    <ProjectPreview project={project} />

                    <div className="mt-5 flex flex-1 flex-col gap-3 px-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <span className="font-mono text-[0.7rem] font-medium text-lavender-text">
                            {String(
                              index + (featuredProject ? 2 : 1),
                            ).padStart(2, "0")}
                          </span>
                          <h3 className="font-display text-xl leading-[1.2] font-bold tracking-[-0.02em] text-ink sm:text-2xl">
                            {project.title}
                          </h3>
                        </div>
                        <span
                          aria-hidden="true"
                          className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border-default bg-surface text-ink-secondary transition-colors duration-200 group-hover:border-accent-text group-hover:bg-accent group-hover:text-accent-fg"
                        >
                          <ArrowUpRight className="size-4" />
                        </span>
                      </div>

                      <p className="text-[0.9375rem] leading-[1.65] text-ink-secondary">
                        {project.summary}
                      </p>

                      <div className="flex flex-wrap gap-2 pt-1">
                        {project.technologies.map((tech) => (
                          <Badge key={tech}>{tech}</Badge>
                        ))}
                      </div>
                    </div>

                    <div className="mt-auto border-t border-border-default px-1 pt-5">
                      <ProjectActions project={project} />
                    </div>
                  </TiltCard3D>
                </StaggerItem>
              ))}
            </StaggerGroup>
          ) : null}
        </div>
      </Container>
    </section>
  );
}
