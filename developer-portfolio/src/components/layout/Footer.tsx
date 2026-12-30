import { ArrowUp } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { SocialLinksRow } from "@/components/ui/SocialIcons";
import { NAV_ITEMS } from "@/data/navigation";
import { PROFILE_DATA } from "@/data/profile";

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-border-default bg-surface py-12">
      <Container className="space-y-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <a
              href="#home"
              className="inline-block rounded-md font-mono text-sm font-semibold tracking-tight text-ink transition-colors hover:text-accent-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            >
              {PROFILE_DATA.name}
            </a>
            <p className="text-sm text-ink-secondary">{PROFILE_DATA.role}</p>
          </div>

          <nav aria-label="Footer navigation">
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-secondary">
              {NAV_ITEMS.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className="rounded-md transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <SocialLinksRow links={PROFILE_DATA.socials} />
        </div>

        <div className="flex flex-col items-start justify-between gap-4 border-t border-border-default pt-6 sm:flex-row sm:items-center">
          <p className="text-sm text-ink-muted">
            © {currentYear} {PROFILE_DATA.name}. All rights reserved.
          </p>
          <a
            href="#home"
            className={buttonClasses("secondary", "sm")}
            aria-label="Back to top"
          >
            <ArrowUp className="size-4" aria-hidden="true" />
            <span>Back to top</span>
          </a>
        </div>
      </Container>
    </footer>
  );
}
