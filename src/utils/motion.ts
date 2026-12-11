import type { Transition } from 'motion/react';

/** Crisp, tactile spring for buttons, tab indicators, and checkbox pops */
export const snappySpring: Transition = {
  type: 'spring',
  stiffness: 460,
  damping: 32,
  mass: 0.8,
};

/** Smooth liquid glide for drawers, bottom sheets, and modals */
export const sheetSpring: Transition = {
  type: 'spring',
  stiffness: 360,
  damping: 34,
  mass: 0.9,
};

/** Restrained ease curve for view transitions (<= 200ms) */
export const viewTransition: Transition = {
  duration: 0.2,
  ease: [0.22, 1, 0.36, 1],
};
