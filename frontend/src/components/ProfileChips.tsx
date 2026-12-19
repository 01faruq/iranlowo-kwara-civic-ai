import { CalendarCheck2, Check, FileCheck2, MapPin, ShoppingBag, Store, Target, AlertCircle } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import type { DocCheckStatusMeta } from '../context/CitizenSessionContext'
import { spring } from '../design/motion'
import type { CitizenProfile } from '../types/api'

interface ProfileChipsProps {
  profile: CitizenProfile | null
  fundingGoal?: string
  docCheckStatus?: DocCheckStatusMeta
  variant?: 'surface' | 'stage'
  className?: string
}

interface ChipEntry {
  key: string
  label: string
  tone: 'neutral' | 'ok' | 'warn'
  icon: typeof MapPin
}

function buildChipEntries(
  profile: CitizenProfile | null,
  fundingGoal?: string,
  docCheckStatus?: DocCheckStatusMeta,
): ChipEntry[] {
  const chips: ChipEntry[] = []

  if (profile) {
    if (profile.location_lga) {
      const locLabel = profile.locality
        ? `${profile.location_lga} (${profile.locality})`
        : profile.location_lga
      chips.push({ key: 'loc', label: locLabel, tone: 'neutral', icon: MapPin })
    }

    if (profile.business_type) {
      chips.push({ key: 'biz', label: profile.business_type, tone: 'neutral', icon: ShoppingBag })
    } else if (profile.citizen_type) {
      const label = profile.citizen_type
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase())
      chips.push({ key: 'biz', label, tone: 'neutral', icon: ShoppingBag })
    }

    if (profile.has_physical_shop === true) {
      chips.push({ key: 'shop', label: 'Physical Stall ✓', tone: 'ok', icon: Store })
    } else if (profile.is_online_only === true) {
      chips.push({ key: 'shop', label: 'Online Only', tone: 'warn', icon: Store })
    }

    if (profile.years_operating !== null && profile.years_operating !== undefined && profile.years_operating > 0) {
      const years = Number.isInteger(profile.years_operating)
        ? profile.years_operating
        : profile.years_operating.toFixed(1)
      chips.push({
        key: 'years',
        label: `${years} ${profile.years_operating === 1 ? 'Year' : 'Years'} ✓`,
        tone: 'ok',
        icon: CalendarCheck2,
      })
    }

    if (profile.docs_owned && profile.docs_owned.length > 0) {
      for (const doc of profile.docs_owned.slice(0, 3)) {
        chips.push({ key: `doc_ok_${doc}`, label: `${doc} ✓`, tone: 'ok', icon: Check })
      }
    } else {
      if (profile.has_nin === true) chips.push({ key: 'nin', label: 'NIN ✓', tone: 'ok', icon: Check })
      if (profile.has_bank_account === true) chips.push({ key: 'bvn', label: 'Bank/BVN ✓', tone: 'ok', icon: Check })
    }

    if (profile.has_kwasrra_id === false) {
      chips.push({ key: 'kwasrra', label: 'KWASRRA Needed', tone: 'warn', icon: AlertCircle })
    } else if (profile.has_kwasrra_id === true) {
      chips.push({ key: 'kwasrra', label: 'KWASRRA ✓', tone: 'ok', icon: Check })
    }
  }

  if (docCheckStatus?.passedDocTypes?.includes('shop_photo')) {
    chips.push({ key: 'doc_stall_photo', label: 'Stall Photo ✓', tone: 'ok', icon: FileCheck2 })
  }

  if (fundingGoal && fundingGoal.trim()) {
    chips.push({ key: 'goal', label: 'Funding Goal ✓', tone: 'ok', icon: Target })
  }

  return chips
}

/**
 * Compact animated glass profile chips rendered beneath the Voice Stage captions
 * and Find Help hero so the citizen immediately sees what Iranlowo understood.
 */
export function ProfileChips({
  profile,
  fundingGoal,
  docCheckStatus,
  variant = 'surface',
  className = '',
}: ProfileChipsProps) {
  const chips = buildChipEntries(profile, fundingGoal, docCheckStatus)
  if (chips.length === 0) return null

  const isStage = variant === 'stage'

  return (
    <div
      className={`flex flex-wrap items-center justify-center gap-1.5 ${className}`}
      role="list"
      aria-label="Understood citizen profile details"
    >
      <AnimatePresence initial={false}>
        {chips.map((chip) => {
          const Icon = chip.icon
          const toneClasses = isStage
            ? chip.tone === 'ok'
              ? 'border-[#34D399]/50 bg-[#065F46]/45 text-[#ECFDF5]'
              : chip.tone === 'warn'
                ? 'border-[#F2C46D]/60 bg-[#92400E]/45 text-[#FEF3C7]'
                : 'border-white/25 bg-white/12 text-white/95'
            : chip.tone === 'ok'
              ? 'border-[#065F46]/35 bg-[#D1FAE5]/85 text-[#065F46]'
              : chip.tone === 'warn'
                ? 'border-[#92400E]/35 bg-[#FEF3C7]/90 text-[#92400E]'
                : 'border-line/80 bg-surface/80 text-ink'

          return (
            <m.span
              key={chip.key}
              role="listitem"
              layout
              initial={{ opacity: 0, scale: 0.85, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={spring.snappy}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-extrabold leading-tight backdrop-blur-md sm:text-xs ${toneClasses}`}
            >
              <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{chip.label}</span>
            </m.span>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
