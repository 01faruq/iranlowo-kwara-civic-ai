import { useId } from 'react'

/**
 * Iranlowo mark: Adire-indigo → Emerald squircle, three concentric "harmony"
 * voice-wave arcs curving around a warm Harmony Gold dot.
 * Inline SVG, decorative (the wordmark carries the accessible name).
 */
export function BrandMark({ size = 44, className }: { size?: number; className?: string }) {
  const gradId = useId()
  const sheenId = useId()
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 40 40"
      className={className}
    >
      <defs>
        <linearGradient id={gradId} x1="4" y1="2" x2="38" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1B2A5C" />
          <stop offset="0.55" stopColor="#134E4A" />
          <stop offset="1" stopColor="#047857" />
        </linearGradient>
        <linearGradient id={sheenId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.22" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill={`url(#${gradId})`} />
      <rect width="40" height="40" rx="12" fill={`url(#${sheenId})`} />
      <g fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round">
        <path d="M13.61 20.03 A7 7 0 0 1 19.97 26.39" opacity="0.95" />
        <path d="M14.05 15.05 A12 12 0 0 1 24.95 25.95" opacity="0.7" />
        <path d="M14.48 10.07 A17 17 0 0 1 29.93 25.52" opacity="0.45" />
      </g>
      <circle cx="13" cy="27" r="3.2" fill="#E8B04A" />
    </svg>
  )
}
