import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";

export default function NotFound() {
  return (
    <main id="main-content" className="grid min-h-screen place-items-center py-16">
      <Container className="max-w-lg">
        <Card className="space-y-4 text-center">
          <p className="font-mono text-xs font-medium tracking-[0.08em] text-accent-text uppercase">
            404
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Page Not Found
          </h1>
          <p className="text-sm text-ink-secondary">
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
