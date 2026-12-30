import { ArrowUp } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { SocialLinksRow } from "@/components/ui/SocialIcons";
import { NAV_ITEMS } from "@/data/navigation";
import { PROFILE_DATA } from "@/data/profile";

const INITIALS = PROFILE_DATA.name
  .split(/\s+/)
  .filter(Boolean)
  .slice(0, 2)
  .map((part) => part[0]?.toUpperCase() ?? "")
  .join("");

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="relative bg-canvas py-14">
      <div
        aria-hidden="true"
        className="gradient-hairline absolute inset-x-0 top-0 h-[2px] opacity-80"
      />
      <Container className="space-y-10">
        <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2.5">
            <a
              href="#home"
              className="group inline-flex items-center gap-2.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            >
              <span className="flex size-8 items-center justify-center rounded-full bg-accent font-mono text-xs font-bold text-accent-fg transition-transform duration-200 group-hover:scale-105">
                {INITIALS || "DP"}
              </span>
              <span className="font-display text-base font-bold tracking-[-0.02em] text-ink">
                {PROFILE_DATA.name}
              </span>
            </a>
            <p className="text-sm text-ink-secondary">{PROFILE_DATA.role}</p>
          </div>

          <nav aria-label="Footer navigation">
            <ul className="flex flex-wrap gap-x-6 gap-y-2.5 text-sm font-medium text-ink-secondary">
              {NAV_ITEMS.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    className="rounded-md transition-colors hover:text-accent-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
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
          <p className="flex items-center gap-2 font-mono text-xs text-ink-muted">
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-accent-text dark:bg-accent"
            />
            <span>
              © {currentYear} {PROFILE_DATA.name}. All rights reserved.
            </span>
          </p>
          <a
            href="#home"
            className={buttonClasses("secondary", "sm")}
            aria-label="Back to top"
          >
            <ArrowUp className="size-3.5" aria-hidden="true" />
            <span>Back to top</span>
          </a>
        </div>
      </Container>
    </footer>
  );
}
