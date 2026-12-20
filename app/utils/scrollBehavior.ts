/**
 * Smooth scrolling, unless the person has asked their system for less motion.
 * Browsers don't check that themselves when scrolling from a script.
 */
export const scrollBehavior = (): ScrollBehavior =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "auto"
    : "smooth";
