import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";

export default function HomePage() {
  return (
    <main id="main-content" className="min-h-screen py-16 sm:py-20 lg:py-24">
      <Container className="space-y-8">
        <div className="flex items-start justify-between gap-4">
          <Reveal>
            <SectionHeading
              id="theme-foundation-heading"
              eyebrow="DP-005 · MCPTE-15"
              title="Light & Dark Theme Ready"
              description="System preference detection, localStorage persistence, flash-free pre-hydration theme initialization, and accessible ThemeToggle are wired."
            />
          </Reveal>
          <ThemeToggle className="shrink-0" />
        </div>

        <Reveal delay={0.07}>
          <Card interactive className="space-y-5">
            <div className="flex flex-wrap gap-2">
              <Badge variant="accent">No FOUC</Badge>
              <Badge>prefers-color-scheme</Badge>
              <Badge>localStorage Persistence</Badge>
              <Badge>Cross-tab Sync</Badge>
              <Badge>MotionConfig Reduced Motion</Badge>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button variant="primary">Primary Action</Button>
              <Button variant="secondary">Secondary Action</Button>
              <Button variant="ghost">Ghost Action</Button>
            </div>
          </Card>
        </Reveal>
      </Container>
    </main>
  );
}
