"use client";

import { useEffect, useState } from "react";
import { MobileMenu } from "@/components/layout/MobileMenu";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Container } from "@/components/ui/Container";
import { NAV_ITEMS } from "@/data/navigation";
import { PROFILE_DATA } from "@/data/profile";
import { cn } from "@/lib/utils";

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [activeHref, setActiveHref] = useState<string>("#home");

  useEffect(() => {
    const lastHref = NAV_ITEMS[NAV_ITEMS.length - 1]?.href;
    const handleScroll = () => {
      setScrolled(window.scrollY > 12);
      if (window.scrollY < 48) {
        setActiveHref("#home");
      } else if (
        lastHref &&
        window.innerHeight + window.scrollY >=
          document.documentElement.scrollHeight - 16
      ) {
        setActiveHref(lastHref);
      }
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const sectionIds = [
      "home",
      ...NAV_ITEMS.map((item) => item.href.replace("#", "")),
    ];
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        const topEntry = visible[0];
        if (topEntry?.target.id) {
          setActiveHref(`#${topEntry.target.id}`);
        }
      },
      { rootMargin: "-25% 0px -60% 0px", threshold: [0.1, 0.25, 0.5] },
    );

    for (const el of elements) {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 h-16 w-full border-b transition-colors duration-200",
        scrolled
          ? "border-border-default bg-surface/85 backdrop-blur-md"
          : "border-transparent bg-canvas/80 backdrop-blur-sm",
      )}
    >
      <Container className="flex h-full items-center justify-between gap-4">
        <a
          href="#home"
          className="shrink-0 rounded-md font-mono text-sm font-semibold tracking-tight text-ink transition-colors hover:text-accent-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
        >
          {PROFILE_DATA.name}
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-0.5 md:flex lg:gap-1"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeHref === item.href;
            return (
              <a
                key={item.href}
                href={item.href}
                aria-current={isActive ? "location" : undefined}
                className={cn(
                  "whitespace-nowrap rounded-lg px-2 py-2 text-[0.8125rem] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas lg:px-3 lg:text-sm",
                  isActive
                    ? "bg-accent-subtle text-accent-text"
                    : "text-ink-secondary hover:bg-subtle hover:text-ink",
                )}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-1">
          <ThemeToggle />
          <MobileMenu items={NAV_ITEMS} activeHref={activeHref} />
        </div>
      </Container>
    </header>
  );
}
