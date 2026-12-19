import { useId } from 'react'

/**
 * 3px Aso-oke inspired geometric accent: a woven strip of tiny diamonds in
 * Harmony Gold over a fine indigo base line. Decorative only.
 */
export function AdireHairline({ className }: { className?: string }) {
  const id = useId()
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className={className}
      width="100%"
      height="3"
      preserveAspectRatio="none"
    >
      <defs>
        <pattern id={id} width="14" height="3" patternUnits="userSpaceOnUse">
          <path d="M0 1.5 L3.5 0 L7 1.5 L3.5 3 Z" fill="#E8B04A" />
          <path d="M7 1.5 L10.5 0 L14 1.5 L10.5 3 Z" fill="#047857" opacity="0.7" />
        </pattern>
      </defs>
      <rect width="100%" height="3" fill={`url(#${id})`} opacity="0.55" />
    </svg>
  )
}
