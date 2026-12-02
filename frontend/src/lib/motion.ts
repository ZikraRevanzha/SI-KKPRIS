import type { MotionProps, Transition, Variants } from 'motion/react';

export const KKPRIS_EASE = [0.22, 1, 0.36, 1] as const;

export const indicatorTransition: Transition = {
  duration: 0.2,
  ease: KKPRIS_EASE,
};

export const pageOutInVariants: Variants = {
  initial: { opacity: 0, y: 8 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.16, ease: KKPRIS_EASE },
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: { duration: 0.11, ease: KKPRIS_EASE },
  },
};

export const stepTransitionProps: MotionProps = {
  initial: { opacity: 0, x: 10 },
  animate: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.16, ease: KKPRIS_EASE },
  },
  exit: {
    opacity: 0,
    x: -10,
    transition: { duration: 0.11, ease: KKPRIS_EASE },
  },
};

export const toastMotionProps: MotionProps = {
  initial: { opacity: 0, y: 12, scale: 0.98 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.18, ease: KKPRIS_EASE },
  },
  exit: {
    opacity: 0,
    x: 24,
    scale: 0.98,
    transition: { duration: 0.14, ease: KKPRIS_EASE },
  },
};

export const alertMotionProps: MotionProps = {
  initial: { opacity: 0, y: -4 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.15, ease: KKPRIS_EASE },
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: { duration: 0.11, ease: KKPRIS_EASE },
  },
};

export const loginCardMotionProps: MotionProps = {
  initial: { opacity: 0, y: 10 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.22, ease: KKPRIS_EASE },
  },
};

export const backToTopMotionProps: MotionProps = {
  initial: { opacity: 0, y: 10, scale: 0.95 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.18, ease: KKPRIS_EASE },
  },
  exit: {
    opacity: 0,
    y: 10,
    scale: 0.95,
    transition: { duration: 0.14, ease: KKPRIS_EASE },
  },
};
