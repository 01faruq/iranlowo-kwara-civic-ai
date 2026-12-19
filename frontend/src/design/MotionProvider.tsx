import { LazyMotion, MotionConfig } from 'motion/react'
import type { ReactNode } from 'react'

// Animation features load in a separate async chunk -> small initial bundle.
const loadFeatures = () => import('./motionFeatures').then((mod) => mod.default)

export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  )
}
