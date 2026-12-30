import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant = "neutral" | "accent" | "coral" | "lavender";

export interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral:
    "border border-border-default bg-subtle/80 text-ink-secondary",
  accent:
    "border border-accent-text/20 bg-accent-subtle text-accent-text",
  coral:
    "border border-coral-text/20 bg-coral-subtle text-coral-text",
  lavender:
    "border border-lavender-text/20 bg-lavender-subtle text-lavender-text",
};

export function Badge({
  children,
  variant = "neutral",
  className,
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-1 font-mono text-[0.7rem] font-medium tracking-[0.02em] transition-colors duration-200",
        VARIANT_CLASSES[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
