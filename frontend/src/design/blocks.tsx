import { AlertCircle, Loader2 } from 'lucide-react'
import { m } from 'motion/react'
import type { ReactNode } from 'react'
import { riseIn } from './motion'

/** Shared form-control look (Daylight + Night via tokens). */
export const inputClass =
  'min-h-[56px] w-full rounded-2xl border border-line bg-canvas px-4 text-base font-semibold text-ink placeholder:text-ink-soft focus:border-brand focus:outline-none'

export const textareaClass =
  'w-full rounded-2xl border border-line bg-canvas p-4 text-base font-medium text-ink placeholder:text-ink-soft focus:border-brand focus:outline-none'

export const labelClass = 'block text-sm font-extrabold text-ink'

/** Top-of-page title block used by every tab so headings feel identical. */
export function PageIntro({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div>
      <h1 className="text-[1.65rem] font-bold leading-tight text-ink">{title}</h1>
      <p className="mt-1.5 text-base font-medium text-ink-soft">{subtitle}</p>
    </div>
  )
}

/** Elevated glass-like surface used for every section. */
export function Surface({
  className = '',
  children,
  ...rest
}: {
  className?: string
  children: ReactNode
} & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-4xl border border-line bg-surface p-5 shadow-float ${className}`}
      {...rest}
    >
      {children}
    </div>
  )
}

/** Animated entrance wrapper for result blocks. */
export function Reveal({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <m.div variants={riseIn} initial="hidden" animate="show" className={className}>
      {children}
    </m.div>
  )
}

export function LoadingNote({ stage }: { stage: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-3 rounded-3xl border border-brand/40 bg-brand/10 p-4 text-sm font-bold text-ink"
    >
      <Loader2 className="h-5 w-5 shrink-0 animate-spin text-brand" aria-hidden="true" />
      <span>{stage}</span>
    </div>
  )
}

/** Error: safety-contract crimson, identical in Daylight and Night. */
export function ErrorNote({ message }: { message: string }) {
  return (
    <div
      role="alert"
      aria-live="assertive"
      className="flex items-start gap-3 rounded-3xl border-2 border-[#991B1B] bg-[#FEE2E2] p-4 text-base font-bold text-[#991B1B]"
    >
      <AlertCircle className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  )
}
