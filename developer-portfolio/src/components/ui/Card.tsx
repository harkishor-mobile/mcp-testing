import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface CardProps {
  children: ReactNode;
  className?: string;
  interactive?: boolean;
  tone?: "default" | "surface" | "glass";
}

const TONE_CLASSES: Record<NonNullable<CardProps["tone"]>, string> = {
  default: "bg-card",
  surface: "bg-surface",
  glass: "glass-panel",
};

export function Card({
  children,
  className,
  interactive = false,
  tone = "default",
}: CardProps) {
  return (
    <div
      className={cn(
        "rounded-3xl border border-border-default p-6",
        TONE_CLASSES[tone],
        interactive &&
          "transition-[transform,border-color,box-shadow] duration-300 ease-out hover:-translate-y-1 hover:border-border-strong hover:shadow-[0_20px_50px_-24px_rgba(0,0,0,0.28)] dark:hover:border-accent-text/40 dark:hover:shadow-[0_24px_60px_-28px_rgba(0,0,0,0.75)]",
        className,
      )}
    >
      {children}
    </div>
  );
}
