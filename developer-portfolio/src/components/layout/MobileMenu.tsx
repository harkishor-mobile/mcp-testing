"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { mobileMenuVariants } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { NavItem } from "@/types/portfolio";

export interface MobileMenuProps {
  items: readonly NavItem[];
  activeHref: string;
}

export function MobileMenu({ items, activeHref }: MobileMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = "mobile-navigation-menu";

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (
        containerRef.current &&
        target instanceof Node &&
        !containerRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative lg:hidden">
      <Button
        ref={triggerRef}
        variant="ghost"
        size="icon"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        className="size-10 border border-border-default bg-card/60"
      >
        {open ? (
          <X className="size-5" aria-hidden="true" />
        ) : (
          <Menu className="size-5" aria-hidden="true" />
        )}
      </Button>

      <AnimatePresence>
        {open ? (
          <motion.nav
            id={menuId}
            aria-label="Mobile navigation"
            variants={mobileMenuVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="glass-panel absolute right-0 mt-3 w-64 rounded-3xl border p-2.5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.55)]"
          >
            <ul className="space-y-1">
              {items.map((item) => {
                const isActive = activeHref === item.href;
                return (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={isActive ? "location" : undefined}
                      className={cn(
                        "flex min-h-11 items-center justify-between rounded-2xl px-4 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
                        isActive
                          ? "bg-accent font-semibold text-accent-fg"
                          : "text-ink-secondary hover:bg-subtle hover:text-ink",
                      )}
                    >
                      <span>{item.label}</span>
                      {isActive ? (
                        <span
                          className="size-1.5 rounded-full bg-accent-fg"
                          aria-hidden="true"
                        />
                      ) : null}
                    </a>
                  </li>
                );
              })}
            </ul>
            <div className="mt-2 border-t border-border-default pt-2.5">
              <a
                href="#contact"
                onClick={() => setOpen(false)}
                className={buttonClasses("primary", "sm", "w-full min-h-11")}
              >
                <span>Let&apos;s Talk</span>
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </a>
            </div>
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
