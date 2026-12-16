import type { Transition, Variants } from 'framer-motion';

/**
 * Shared Motion System Tokens for Paytm Neev
 * GPU-friendly (transform + opacity only)
 */

export const MOTION_DURATIONS = {
  micro: 0.2, // 150-250ms
  card: 0.38, // 300-500ms
  hero: 0.95, // 800-1200ms
  shimmer: 1.4,
  pulseCycle: 4.0,
} as const;

export const MOTION_EASINGS = {
  entrance: [0.22, 1, 0.36, 1] as [number, number, number, number],
  loop: 'easeInOut' as const,
};

export const MOTION_SPRING: Transition = {
  type: 'spring',
  stiffness: 260,
  damping: 22,
};

export const STAGGER_DELAY = 0.06; // 60ms

export const staggerContainerVariants: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: STAGGER_DELAY,
    },
  },
};

export const fadeUpCardVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 16,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: MOTION_DURATIONS.card,
      ease: MOTION_EASINGS.entrance,
    },
  },
};

export const screenSlideVariants: Variants = {
  initial: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 16 : -16,
  }),
  animate: {
    opacity: 1,
    x: 0,
    transition: {
      duration: 0.26,
      ease: MOTION_EASINGS.entrance,
    },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -16 : 16,
    transition: {
      duration: 0.18,
      ease: MOTION_EASINGS.entrance,
    },
  }),
};

export const modalBackdropVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: MOTION_DURATIONS.micro, ease: MOTION_EASINGS.entrance },
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.16 },
  },
};

export const modalPanelVariants: Variants = {
  hidden: { opacity: 0, y: 20, scale: 0.97 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: MOTION_SPRING,
  },
  exit: {
    opacity: 0,
    y: 16,
    scale: 0.97,
    transition: { duration: 0.18 },
  },
};

export const sheetSlideVariants: Variants = {
  hidden: { y: '100%', opacity: 0.6 },
  visible: {
    y: 0,
    opacity: 1,
    transition: MOTION_SPRING,
  },
  exit: {
    y: '100%',
    opacity: 0.6,
    transition: { duration: 0.22, ease: MOTION_EASINGS.entrance },
  },
};

export const chipStaggerContainer: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: STAGGER_DELAY,
    },
  },
};

export const chipLeftVariants: Variants = {
  hidden: { opacity: 0, x: -12 },
  visible: {
    opacity: 1,
    x: 0,
    transition: {
      duration: MOTION_DURATIONS.micro,
      ease: MOTION_EASINGS.entrance,
    },
  },
};

export const buttonMotionProps = {
  whileHover: { y: -1.5 },
  whileTap: { scale: 0.97 },
  transition: MOTION_SPRING,
};
