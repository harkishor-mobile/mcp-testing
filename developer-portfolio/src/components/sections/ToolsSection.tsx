import { GitBranch, Palette, Terminal } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { StaggerGroup, StaggerItem } from "@/components/ui/MotionPrimitives";
import { Reveal } from "@/components/ui/Reveal";
import { TiltCard3D, type AccentTone } from "@/components/ui/Scene3D";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { TOOL_CATEGORIES } from "@/data/tools";

const TOOL_STYLE_MAP: readonly {
  icon: typeof Terminal;
  tone: AccentTone;
  accent: string;
}[] = [
  {
    icon: Terminal,
    tone: "mint",
    accent: "bg-accent-subtle text-accent-text border-accent-text/20",
  },
  {
    icon: GitBranch,
    tone: "lavender",
    accent: "bg-lavender-subtle text-lavender-text border-lavender-text/20",
  },
  {
    icon: Palette,
    tone: "coral",
    accent: "bg-coral-subtle text-coral-text border-coral-text/20",
  },
];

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
              TOOL_STYLE_MAP[0]!;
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
                    className={`slab-3d flex size-12 shrink-0 items-center justify-center rounded-2xl border ${style.accent}`}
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

                <StaggerGroup className="grid grid-cols-2 gap-3.5 sm:grid-cols-4 lg:col-span-8">
                  {category.tools.map((tool) => (
                    <StaggerItem key={tool}>
                      <TiltCard3D
                        tone={style.tone}
                        maxTilt={14}
                        innerClassName="rounded-2xl"
                      >
                        <div className="flex h-full min-h-14 items-center justify-center px-4 py-3 text-center font-mono text-xs font-medium text-ink sm:text-[0.8125rem]">
                          {tool}
                        </div>
                      </TiltCard3D>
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
