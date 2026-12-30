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
        <Reveal>
          <SectionHeading
            id="design-foundation-heading"
            eyebrow="DP-004 · MCPTE-14"
            title="Design Foundation Ready"
            description="Semantic light and dark design tokens, Inter and JetBrains Mono typography, and six reusable UI primitives are configured."
          />
        </Reveal>

        <Reveal delay={0.07}>
          <Card interactive className="space-y-5">
            <div className="flex flex-wrap gap-2">
              <Badge variant="accent">WCAG AA Tokens</Badge>
              <Badge>Container</Badge>
              <Badge>SectionHeading</Badge>
              <Badge>Button</Badge>
              <Badge>Card</Badge>
              <Badge>Badge</Badge>
              <Badge>Reveal</Badge>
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
