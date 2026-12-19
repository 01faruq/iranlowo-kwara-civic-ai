import { useId } from 'react'

/**
 * 2px Aso-oke inspired geometric accent: a crisp woven strip of tiny diamonds
 * in Harmony Gold and Emerald. Decorative only.
 */
export function AdireHairline({ className }: { className?: string }) {
  const id = useId()
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className={className}
      width="100%"
      height="2"
      preserveAspectRatio="none"
    >
      <defs>
        <pattern id={id} width="12" height="2" patternUnits="userSpaceOnUse">
          <path d="M0 1 L3 0 L6 1 L3 2 Z" fill="#DF9F28" />
          <path d="M6 1 L9 0 L12 1 L9 2 Z" fill="#047857" opacity="0.7" />
        </pattern>
      </defs>
      <rect width="100%" height="2" fill={`url(#${id})`} opacity="0.55" />
    </svg>
  )
}
