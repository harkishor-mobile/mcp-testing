import { GitBranch, Palette, Terminal } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { StaggerGroup, StaggerItem } from "@/components/ui/MotionPrimitives";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { TOOL_CATEGORIES } from "@/data/tools";

const TOOL_STYLE_MAP = [
  {
    icon: Terminal,
    accent: "bg-accent-subtle text-accent-text border-accent-text/20",
    hover: "hover:border-accent-text/45",
  },
  {
    icon: GitBranch,
    accent: "bg-lavender-subtle text-lavender-text border-lavender-text/20",
    hover: "hover:border-lavender-text/45",
  },
  {
    icon: Palette,
    accent: "bg-coral-subtle text-coral-text border-coral-text/20",
    hover: "hover:border-coral-text/45",
  },
] as const;

export function ToolsSection() {
  return (
    <section
      id="tools"
      aria-labelledby="tools-heading"
      className="relative scroll-mt-24 border-t border-border-default py-20 sm:py-24 lg:py-28"
    >
      <Container className="space-y-14">
        <Reveal>
          <SectionHeading
            id="tools-heading"
            eyebrow="06 / Tools"
            title="Daily workflow & essential"
            accentWord="tooling"
            tone="accent"
          />
        </Reveal>

        <div className="divide-y divide-border-default border-y border-border-default">
          {TOOL_CATEGORIES.map((category, index) => {
            const style =
              TOOL_STYLE_MAP[index % TOOL_STYLE_MAP.length] ??
              TOOL_STYLE_MAP[0];
            const Icon = style.icon;

            return (
              <div
                key={category.id}
                className="grid gap-6 py-8 lg:grid-cols-12 lg:items-center lg:py-10"
              >
                <Reveal
                  delay={index * 0.05}
                  className="flex items-center gap-4 lg:col-span-4"
                >
                  <span
                    className={`flex size-11 shrink-0 items-center justify-center rounded-2xl border ${style.accent}`}
                  >
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <div className="space-y-0.5">
                    <span className="font-mono text-[0.6875rem] text-ink-muted">
                      0{index + 1}
                    </span>
                    <h3 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                      {category.name}
                    </h3>
                  </div>
                </Reveal>

                <StaggerGroup className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-8">
                  {category.tools.map((tool) => (
                    <StaggerItem key={tool}>
                      <div
                        className={`flex h-full min-h-14 items-center justify-center rounded-2xl border border-border-default bg-card px-4 py-3 text-center font-mono text-xs font-medium text-ink transition-[transform,border-color,background-color] duration-200 hover:-translate-y-0.5 hover:bg-subtle sm:text-[0.8125rem] ${style.hover}`}
                      >
                        {tool}
                      </div>
                    </StaggerItem>
                  ))}
                </StaggerGroup>
              </div>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
