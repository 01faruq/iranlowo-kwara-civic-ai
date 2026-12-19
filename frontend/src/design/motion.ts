/**
 * Motion tokens — one vocabulary for every animation in Iranlowo.
 * Springs for UI (feels physical), short durations for fades. Always animate
 * transform + opacity only; <MotionConfig reducedMotion="user"> handles a11y.
 */
export const spring = {
  snappy: { type: 'spring', stiffness: 520, damping: 34 },
  soft: { type: 'spring', stiffness: 220, damping: 26 },
  bouncy: { type: 'spring', stiffness: 320, damping: 17 },
} as const

export const duration = {
  fast: 0.16,
  base: 0.28,
  slow: 0.5,
} as const

export const staggerList = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.04 } },
} as const

export const riseIn = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: spring.soft },
} as const

export const tickIn = {
  hidden: { opacity: 0, x: -10 },
  show: { opacity: 1, x: 0, transition: spring.snappy },
} as const
