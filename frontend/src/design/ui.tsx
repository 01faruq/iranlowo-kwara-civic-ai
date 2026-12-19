import { m } from 'motion/react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { spring } from './motion'

/* ---------- Button ---------- */
type ButtonTone = 'brand' | 'soft' | 'ghost' | 'stage'

const BUTTON_TONES: Record<ButtonTone, string> = {
  brand: 'bg-brand text-on-brand shadow-float hover:bg-brand-hover',
  soft: 'bg-sand text-ink border border-line hover:bg-line/60',
  ghost: 'bg-transparent text-ink hover:bg-sand',
  stage: 'bg-white/10 text-white border border-white/20 backdrop-blur hover:bg-white/20',
}

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onDrag' | 'onDragStart' | 'onDragEnd' | 'onAnimationStart'> {
  tone?: ButtonTone
  children: ReactNode
}

/** 56px minimum touch target, spring press feedback. */
export function Button({ tone = 'brand', className = '', children, ...rest }: ButtonProps) {
  return (
    <m.button
      whileTap={{ scale: 0.96 }}
      transition={spring.snappy}
      className={`inline-flex min-h-[56px] items-center justify-center gap-2 rounded-full px-6 text-base font-extrabold transition-colors disabled:opacity-50 ${BUTTON_TONES[tone]} ${className}`}
      {...rest}
    >
      {children}
    </m.button>
  )
}

/* ---------- Chip ---------- */
interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onDrag' | 'onDragStart' | 'onDragEnd' | 'onAnimationStart'> {
  tone?: 'day' | 'stage'
  children: ReactNode
}

export function Chip({ tone = 'day', className = '', children, ...rest }: ChipProps) {
  const palette =
    tone === 'stage'
      ? 'border-white/20 bg-white/10 text-white hover:bg-white/20'
      : 'border-line bg-surface text-ink hover:bg-sand'
  return (
    <m.button
      whileTap={{ scale: 0.94 }}
      transition={spring.snappy}
      className={`inline-flex min-h-[56px] shrink-0 items-center gap-2 rounded-full border px-5 text-base font-bold backdrop-blur transition-colors disabled:opacity-50 ${palette} ${className}`}
      {...rest}
    >
      {children}
    </m.button>
  )
}

/* ---------- Card ---------- */
export function Card({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={`rounded-4xl border border-line bg-surface p-5 shadow-float ${className}`}
    >
      {children}
    </div>
  )
}

/* ---------- Skeleton ---------- */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton rounded-2xl ${className}`} />
}
