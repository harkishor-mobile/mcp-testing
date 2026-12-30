"use client";

import {
  animate,
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  DEFAULT_VIEWPORT,
  fadeInScaleVariants,
  maskLineVariants,
  MOTION_DURATION,
  MOTION_EASE,
  staggerContainerVariants,
  staggerItemVariants,
} from "@/lib/motion";

export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="gradient-hairline fixed inset-x-0 top-0 z-50 h-[3px] origin-left"
    />
  );
}

export interface TextMaskRevealProps {
  children: ReactNode;
  delay?: number;
  className?: string;
}

export function TextMaskReveal({
  children,
  delay = 0,
  className,
}: TextMaskRevealProps) {
  return (
    <span className="block overflow-hidden pb-1">
      <motion.span
        variants={maskLineVariants}
        initial="hidden"
        animate="visible"
        transition={{
          duration: MOTION_DURATION.hero,
          ease: MOTION_EASE,
          delay,
        }}
        className={className ? `block ${className}` : "block"}
      >
        {children}
      </motion.span>
    </span>
  );
}

export interface ImageRevealProps {
  children: ReactNode;
  delay?: number;
  className?: string;
}

export function ImageReveal({
  children,
  delay = 0,
  className,
}: ImageRevealProps) {
  return (
    <motion.div
      variants={fadeInScaleVariants}
      initial="hidden"
      whileInView="visible"
      viewport={DEFAULT_VIEWPORT}
      transition={{
        duration: 0.65,
        ease: MOTION_EASE,
        delay,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export interface StaggerGroupProps {
  children: ReactNode;
  className?: string;
}

export function StaggerGroup({ children, className }: StaggerGroupProps) {
  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      whileInView="visible"
      viewport={DEFAULT_VIEWPORT}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export interface StaggerItemProps {
  children: ReactNode;
  className?: string;
}

export function StaggerItem({ children, className }: StaggerItemProps) {
  return (
    <motion.div variants={staggerItemVariants} className={className}>
      {children}
    </motion.div>
  );
}

export interface AnimatedCounterProps {
  value: number;
  suffix?: string;
  className?: string;
}

export function AnimatedCounter({
  value,
  suffix = "",
  className,
}: AnimatedCounterProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: "some" });
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (!inView || prefersReduced) {
      return;
    }

    const controls = animate(0, value, {
      duration: MOTION_DURATION.counter,
      ease: MOTION_EASE,
      onUpdate: (latest) => {
        setDisplay(Math.round(latest));
      },
    });

    return () => controls.stop();
  }, [inView, prefersReduced, value]);

  return (
    <span ref={ref} className={className}>
      {inView && !prefersReduced ? display : value}
      {suffix}
    </span>
  );
}

export interface ParallaxFrameProps {
  children: ReactNode;
  offset?: number;
  className?: string;
}

export function ParallaxFrame({
  children,
  offset = 28,
  className,
}: ParallaxFrameProps) {
  const ref = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [-offset, offset]);

  return (
    <div ref={ref} className={className}>
      <motion.div style={prefersReduced ? undefined : { y }}>
        {children}
      </motion.div>
    </div>
  );
}

export interface FloatingBadgeProps {
  children: ReactNode;
  delay?: number;
  distance?: number;
  duration?: number;
  className?: string;
}

export function FloatingBadge({
  children,
  delay = 0,
  distance = 7,
  duration = 5.2,
  className,
}: FloatingBadgeProps) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={
        prefersReduced
          ? { opacity: 1, scale: 1 }
          : {
              opacity: 1,
              scale: 1,
              y: [0, -distance, 0],
            }
      }
      transition={
        prefersReduced
          ? { duration: 0.3 }
          : {
              opacity: { duration: 0.45, delay: 0.45 + delay },
              scale: { duration: 0.45, delay: 0.45 + delay, ease: MOTION_EASE },
              y: {
                duration,
                repeat: Number.POSITIVE_INFINITY,
                repeatType: "mirror",
                ease: "easeInOut",
                delay,
              },
            }
      }
      className={className}
    >
      {children}
    </motion.div>
  );
}

export interface TimelineTrackProps {
  children: ReactNode;
  className?: string;
}

export function TimelineTrack({ children, className }: TimelineTrackProps) {
  const ref = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 75%", "end 60%"],
  });
  const scaleY = useSpring(scrollYProgress, {
    stiffness: 160,
    damping: 28,
    restDelta: 0.001,
  });

  return (
    <div ref={ref} className={className ? `relative ${className}` : "relative"}>
      <div
        aria-hidden="true"
        className="absolute top-3 bottom-3 left-[11px] w-[2px] rounded-full bg-border-default sm:left-[15px]"
      />
      <motion.div
        aria-hidden="true"
        style={{ scaleY: prefersReduced ? 1 : scaleY }}
        className="gradient-hairline absolute top-3 bottom-3 left-[11px] w-[2px] origin-top rounded-full sm:left-[15px]"
      />
      {children}
    </div>
  );
}

export interface HoverLiftProps {
  children: ReactNode;
  className?: string;
}

export function HoverLift({ children, className }: HoverLiftProps) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      whileHover={prefersReduced ? undefined : { y: -4 }}
      transition={{ duration: 0.22, ease: MOTION_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
