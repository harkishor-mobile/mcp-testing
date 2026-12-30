import type { Transition, Variants } from "framer-motion";

export const MOTION_EASE = [0.22, 1, 0.36, 1] as const;

export const MOTION_DURATION = {
  micro: 0.18,
  menu: 0.22,
  reveal: 0.45,
} as const;

export const MOTION_STAGGER = 0.07;
export const MAX_STAGGER_DELAY = 0.28;

export const DEFAULT_VIEWPORT = {
  once: true,
  amount: "some" as const,
};

export const REVEAL_TRANSITION: Transition = {
  duration: MOTION_DURATION.reveal,
  ease: MOTION_EASE,
};

export const MENU_TRANSITION: Transition = {
  duration: MOTION_DURATION.menu,
  ease: MOTION_EASE,
};

export const fadeInUpVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 16,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: REVEAL_TRANSITION,
  },
};

export const mobileMenuVariants: Variants = {
  hidden: {
    opacity: 0,
    y: -8,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: MENU_TRANSITION,
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: MENU_TRANSITION,
  },
};
