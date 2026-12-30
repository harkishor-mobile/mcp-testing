"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";
import {
  DEFAULT_VIEWPORT,
  fadeInUpVariants,
  MOTION_DURATION,
  MOTION_EASE,
} from "@/lib/motion";

export interface RevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
}

export function Reveal({ children, className, delay = 0 }: RevealProps) {
  return (
    <motion.div
      variants={fadeInUpVariants}
      initial="hidden"
      whileInView="visible"
      viewport={DEFAULT_VIEWPORT}
      transition={{
        duration: MOTION_DURATION.reveal,
        ease: MOTION_EASE,
        delay,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
