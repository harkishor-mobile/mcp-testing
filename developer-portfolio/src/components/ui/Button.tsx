import type { ComponentPropsWithRef } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "coral" | "secondary" | "ghost";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

const BASE_CLASSES =
  "inline-flex items-center justify-center gap-2 rounded-full text-sm font-semibold tracking-[-0.01em] transition-[transform,background-color,border-color,color,box-shadow] duration-200 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-50";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-accent-fg shadow-sm hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-[0_10px_28px_-8px_var(--mesh-mint)]",
  coral:
    "bg-coral text-accent-fg shadow-sm hover:-translate-y-0.5 hover:bg-coral-hover hover:shadow-[0_10px_28px_-8px_var(--mesh-coral)]",
  secondary:
    "border border-border-strong bg-card/80 text-ink hover:-translate-y-0.5 hover:border-accent-text hover:bg-subtle",
  ghost:
    "bg-transparent text-ink-secondary hover:bg-subtle hover:text-ink",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-10 px-4 py-2 text-xs sm:text-[0.8125rem]",
  md: "min-h-11 px-5 py-2.5",
  lg: "min-h-12 px-7 py-3 text-[0.9375rem]",
  icon: "size-11 sm:size-10",
};

export function buttonClasses(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className?: string,
): string {
  return cn(
    BASE_CLASSES,
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    className,
  );
}

export interface ButtonProps extends ComponentPropsWithRef<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({
  variant = "primary",
  size = "md",
  type = "button",
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses(variant, size, className)}
      {...props}
    />
  );
}
