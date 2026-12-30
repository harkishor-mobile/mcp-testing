"use client";

import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useState } from "react";
import { MobileMenu } from "@/components/layout/MobileMenu";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { buttonClasses } from "@/components/ui/Button";
import { NAV_ITEMS } from "@/data/navigation";
import { PROFILE_DATA } from "@/data/profile";
import { SPRING_SNAPPY } from "@/lib/motion";
import { cn } from "@/lib/utils";

const INITIALS = PROFILE_DATA.name
  .split(/\s+/)
  .filter(Boolean)
  .slice(0, 2)
  .map((part) => part[0]?.toUpperCase() ?? "")
  .join("");

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [activeHref, setActiveHref] = useState<string>("#home");

  useEffect(() => {
    const lastHref = NAV_ITEMS[NAV_ITEMS.length - 1]?.href;
    const handleScroll = () => {
      setScrolled(window.scrollY > 24);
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
    <header className="pointer-events-none sticky top-0 z-40 w-full px-3 pt-3 sm:px-6 sm:pt-4">
      <div
        className={cn(
          "pointer-events-auto mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-2 rounded-full border px-3 transition-[background-color,border-color,box-shadow] duration-300 sm:h-16 sm:px-4",
          scrolled
            ? "glass-panel shadow-[0_14px_40px_-20px_rgba(0,0,0,0.45)]"
            : "border-border-default/70 bg-card/55 backdrop-blur-md",
        )}
      >
        <a
          href="#home"
          className="group flex shrink-0 items-center gap-2.5 rounded-full pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
        >
          <span className="flex size-8 items-center justify-center rounded-full bg-accent font-mono text-xs font-bold text-accent-fg transition-transform duration-200 group-hover:scale-105">
            {INITIALS || "DP"}
          </span>
          <span className="hidden font-display text-sm font-semibold tracking-[-0.02em] text-ink sm:inline">
            {PROFILE_DATA.name}
          </span>
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-0.5 lg:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeHref === item.href;
            return (
              <a
                key={item.href}
                href={item.href}
                aria-current={isActive ? "location" : undefined}
                className={cn(
                  "relative whitespace-nowrap rounded-full px-3.5 py-2 text-[0.8125rem] font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
                  isActive
                    ? "text-accent-fg"
                    : "text-ink-secondary hover:text-ink",
                )}
              >
                {isActive ? (
                  <motion.span
                    layoutId="active-nav-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 -z-10 rounded-full bg-accent"
                  />
                ) : null}
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5">
          <ThemeToggle />
          <a
            href="#contact"
            className={buttonClasses(
              "primary",
              "sm",
              "hidden min-h-9 px-4 lg:inline-flex",
            )}
          >
            <span>Let&apos;s Talk</span>
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </a>
          <MobileMenu items={NAV_ITEMS} activeHref={activeHref} />
        </div>
      </div>
    </header>
  );
}
