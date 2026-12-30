import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";

export default function NotFound() {
  return (
    <main
      id="main-content"
      className="dot-grid relative grid min-h-screen place-items-center overflow-hidden py-16"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/4 -z-10 size-80 rounded-full blur-[110px]"
        style={{ backgroundColor: "var(--mesh-mint)" }}
      />
      <Container className="max-w-lg">
        <Card className="relative space-y-5 overflow-hidden p-8 text-center">
          <div
            aria-hidden="true"
            className="gradient-hairline absolute inset-x-0 top-0 h-[3px]"
          />
          <p className="font-mono text-xs font-semibold tracking-[0.14em] text-coral-text uppercase">
            Error 404
          </p>
          <h1 className="font-display text-4xl font-bold tracking-[-0.03em] text-ink">
            Page Not Found
          </h1>
          <p className="text-sm leading-relaxed text-ink-secondary">
            The page you are looking for does not exist or has been moved.
          </p>
          <div className="pt-2">
            <Link href="/" className={buttonClasses("primary", "md")}>
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span>Back to Portfolio</span>
            </Link>
          </div>
        </Card>
      </Container>
    </main>
  );
}
