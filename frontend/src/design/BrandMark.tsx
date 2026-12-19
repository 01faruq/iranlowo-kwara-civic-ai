import { useId } from 'react'

/**
 * Iranlowo mark: Adire-indigo → Emerald squircle (rx=10), three concentric
 * white/emerald "harmony" voice-wave arcs rising toward a Harmony Gold dot.
 * Inline SVG, decorative (the wordmark carries the accessible name).
 */
export function BrandMark({ size = 32, className }: { size?: number; className?: string }) {
  const gradId = useId()
  const sheenId = useId()
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className={className}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#0F1A3D" />
          <stop offset="1" stopColor="#047857" />
        </linearGradient>
        <linearGradient id={sheenId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.22" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="10" fill={`url(#${gradId})`} />
      <rect width="32" height="32" rx="10" fill={`url(#${sheenId})`} />
      <g fill="none" strokeWidth="2.1" strokeLinecap="round">
        <path d="M8.54 18.59 A6 6 0 0 1 13.41 23.46" stroke="#FFFFFF" opacity="0.96" />
        <path d="M9.32 14.16 A10.5 10.5 0 0 1 17.84 22.68" stroke="#A7F3D0" opacity="0.88" />
        <path d="M10.10 9.73 A15 15 0 0 1 22.27 21.90" stroke="#34D399" opacity="0.78" />
      </g>
      <circle cx="22.5" cy="9.5" r="2.7" fill="#DF9F28" />
    </svg>
  )
}
