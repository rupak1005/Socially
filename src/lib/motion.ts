import type { Transition, Variants } from "motion/react";

/**
 * Motion tokens.
 *
 * The TS mirror of the `--duration-*` / `--ease-*` tokens in `globals.css`. Two
 * systems animate in this app (CSS transitions on hover/focus, Motion springs on
 * state change) and they have to agree, or a hover and the layout shift it triggers
 * will visibly run at different speeds.
 *
 * Durations are perceptual budgets:
 *   instant (90ms)  — colour/opacity feedback; below the threshold where delay is felt
 *   fast    (150ms) — small transforms, icon swaps
 *   base    (220ms) — enter/exit of content, disclosure
 *   slow    (340ms) — full-panel or route-level transitions only
 *
 * Springs are specified by `visualDuration` + `bounce` rather than by physical
 * stiffness/damping, which is Motion's recommended parameterisation: `visualDuration`
 * is the time to *visually* arrive (ignoring the settle tail), so it composes with the
 * duration budget above, and `bounce` reads directly as "how springy".
 */
export const DURATION = {
  instant: 0.09,
  fast: 0.15,
  base: 0.22,
  slow: 0.34,
} as const;

export const EASE = {
  /** Fast out, gentle settle. The default for anything entering. */
  outQuint: [0.22, 1, 0.36, 1],
  inOutQuint: [0.83, 0, 0.17, 1],
} as const;

export const SPRING = {
  /** Tactile confirmation of a discrete action — a like, a toggle. Slight overshoot. */
  tap: { type: "spring", visualDuration: DURATION.fast, bounce: 0.42 },
  /** Elements changing size or position. No overshoot: overshoot on layout looks broken. */
  layout: { type: "spring", visualDuration: DURATION.base, bounce: 0 },
  /** Content appearing or disappearing. A trace of bounce reads as physical. */
  enter: { type: "spring", visualDuration: DURATION.base, bounce: 0.16 },
} as const satisfies Record<string, Transition>;

/**
 * Stagger for lists. Capped deliberately: with more than ~8 items a per-item delay
 * turns into a visible wave and the last row arrives late enough to feel broken, so
 * the delay is computed from a clamped index.
 */
export const STAGGER_STEP = 0.035;
export const STAGGER_MAX_ITEMS = 8;

export const staggerDelay = (index: number): number =>
  Math.min(index, STAGGER_MAX_ITEMS) * STAGGER_STEP;

/**
 * Shared enter variant for feed/list items: rise and fade, no scale. Scaling text
 * during entry causes a moment of blurry subpixel rendering, so it is avoided.
 */
export const listItemVariants = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0 },
} as const satisfies Variants;

/**
 * Progressive disclosure (comment threads, expandable sections). Animating `height`
 * from `auto` requires Motion's `height: "auto"` support; `overflow: hidden` during
 * the transition prevents the content painting outside the collapsing box.
 */
export const disclosureVariants = {
  collapsed: { height: 0, opacity: 0 },
  expanded: { height: "auto", opacity: 1 },
} as const satisfies Variants;

/**
 * Resolves a transition against the user's motion preference.
 *
 * Returning a zero-duration transition rather than skipping the animation keeps the
 * component tree identical between the two branches — the element still mounts, still
 * ends at its target value, and no conditional rendering is needed. That is what makes
 * reduced-motion support a one-line change at each call site instead of a fork.
 */
export const withReducedMotion = (transition: Transition, shouldReduce: boolean): Transition =>
  shouldReduce ? { duration: 0 } : transition;
