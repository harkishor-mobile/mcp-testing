"use client";

import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "framer-motion";
import { useRef, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type AccentTone = "mint" | "coral" | "lavender";

const GLOW_VARS: Record<AccentTone, string> = {
  mint: "var(--mesh-mint)",
  coral: "var(--mesh-coral)",
  lavender: "var(--mesh-lavender)",
};

export interface TiltCard3DProps {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  maxTilt?: number;
  tone?: AccentTone;
  elevated?: boolean;
}

export function TiltCard3D({
  children,
  className,
  innerClassName,
  maxTilt = 8,
  tone = "mint",
  elevated = true,
}: TiltCard3DProps) {
  const ref = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const spotX = useMotionValue(50);
  const spotY = useMotionValue(50);
  const hovered = useMotionValue(0);

  const rotateX = useSpring(rawX, { stiffness: 260, damping: 24, mass: 0.5 });
  const rotateY = useSpring(rawY, { stiffness: 260, damping: 24, mass: 0.5 });
  const sheenOpacity = useSpring(hovered, { stiffness: 240, damping: 28 });

  const spotlight = useMotionTemplate`radial-gradient(340px circle at ${spotX}% ${spotY}%, ${GLOW_VARS[tone]}, transparent 68%)`;

  const handleMove = (event: PointerEvent<HTMLDivElement>) => {
    if (prefersReduced || event.pointerType === "touch") return;
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    rawX.set((0.5 - py) * maxTilt * 2);
    rawY.set((px - 0.5) * maxTilt * 2);
    spotX.set(px * 100);
    spotY.set(py * 100);
    hovered.set(1);
  };

  const handleLeave = () => {
    rawX.set(0);
    rawY.set(0);
    hovered.set(0);
  };

  return (
    <div className={cn("scene-perspective h-full", className)}>
      <motion.div
        ref={ref}
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        style={
          prefersReduced
            ? undefined
            : {
                rotateX,
                rotateY,
                transformStyle: "preserve-3d",
              }
        }
        className={cn(
          "group relative h-full rounded-3xl border border-border-default bg-card transition-[border-color,box-shadow] duration-300",
          elevated && "slab-3d",
          tone === "mint" && "hover:border-accent-text/55",
          tone === "coral" && "hover:border-coral-text/55",
          tone === "lavender" && "hover:border-lavender-text/55",
          innerClassName,
        )}
      >
        <motion.div
          aria-hidden="true"
          style={{
            background: spotlight,
            opacity: prefersReduced ? 0 : sheenOpacity,
          }}
          className="pointer-events-none absolute inset-0 rounded-[inherit]"
        />
        <div
          className="relative flex h-full flex-col"
          style={prefersReduced ? undefined : { transform: "translateZ(20px)" }}
        >
          {children}
        </div>
      </motion.div>
    </div>
  );
}

export interface HudTagProps {
  children: ReactNode;
  tone?: AccentTone;
  className?: string;
}

const HUD_TONE: Record<AccentTone, string> = {
  mint: "text-accent-text bg-accent-subtle/90",
  coral: "text-coral-text bg-coral-subtle/90",
  lavender: "text-lavender-text bg-lavender-subtle/90",
};

export function HudTag({ children, tone = "mint", className }: HudTagProps) {
  return (
    <span
      className={cn(
        "hud-bracket inline-flex items-center gap-1.5 px-3 py-1 font-mono text-[0.6875rem] font-semibold tracking-[0.12em] uppercase backdrop-blur-md",
        HUD_TONE[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export interface IsoBlockProps {
  width: number;
  depth: number;
  height: number;
  topClassName?: string;
  leftClassName?: string;
  rightClassName?: string;
  className?: string;
  children?: ReactNode;
}

export function IsoBlock({
  width,
  depth,
  height,
  topClassName = "bg-card border border-border-strong",
  leftClassName = "bg-surface border border-border-default",
  rightClassName = "bg-canvas border border-border-default",
  className,
  children,
}: IsoBlockProps) {
  return (
    <div
      className={cn("preserve-3d relative", className)}
      style={{ width, height: depth }}
    >
      {/* Top face */}
      <div
        className={cn("absolute inset-0", topClassName)}
        style={{ transform: `translateZ(${height}px)` }}
      >
        {children}
      </div>
      {/* Front-right face (positive Y edge) */}
      <div
        className={cn("absolute inset-x-0 bottom-0 origin-bottom", leftClassName)}
        style={{
          height,
          transform: "rotateX(-90deg)",
        }}
      />
      {/* Front-left face (positive X edge) */}
      <div
        className={cn("absolute inset-y-0 right-0 origin-right", rightClassName)}
        style={{
          width: height,
          transform: "rotateY(90deg)",
        }}
      />
    </div>
  );
}
