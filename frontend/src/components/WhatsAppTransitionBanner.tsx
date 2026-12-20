import { Award, ExternalLink, MessageCircle, Play, X } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { useState } from 'react'
import { ensurePlaybackContext } from '../audio/analysers'
import { useCitizenSession } from '../context/CitizenSessionContext'
import { AdireHairline } from '../design/AdireHairline'
import { duration, spring } from '../design/motion'
import { SHELL_COPY } from '../i18n/copy'
import type { LanguageCode } from '../types/api'

interface WhatsAppTransitionBannerProps {
  language: LanguageCode
}

const WHATSAPP_URL = (() => {
  const raw = (import.meta.env.VITE_WHATSAPP_URL as string | undefined)?.trim() || ''
  return /^https?:\/\//i.test(raw) ? raw : ''
})()

/**
 * Post-hackathon announcement banner keeping the live Vercel demo active
 * while directing visitors to the upcoming native WhatsApp Voice Bot.
 * Auto-hides while an interactive Stage Demo journey is playing.
 */
export function WhatsAppTransitionBanner({ language }: WhatsAppTransitionBannerProps) {
  const { stageDemo, startStageDemo } = useCitizenSession()
  const [collapsed, setCollapsed] = useState(false)
  const copy = SHELL_COPY[language].transitionBanner

  if (stageDemo.active) return null

  return (
    <div className="no-print mb-4">
      <AnimatePresence mode="wait" initial={false}>
        {collapsed ? (
          <m.button
            key="whatsapp-banner-collapsed"
            type="button"
            onClick={() => setCollapsed(false)}
            aria-expanded={false}
            aria-label={copy.expandLabel}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: duration.fast }}
            className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-full border border-line bg-surface px-3.5 py-2 text-left text-xs font-bold text-ink shadow-sm transition-colors hover:bg-sand"
          >
            <span className="flex min-w-0 items-center gap-2">
              <MessageCircle className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
              <span className="truncate">{copy.collapsedLabel}</span>
            </span>
            <span className="shrink-0 rounded-full bg-brand/12 px-2 py-0.5 text-[10px] font-extrabold text-brand">
              2nd Place
            </span>
          </m.button>
        ) : (
          <m.section
            key="whatsapp-banner-expanded"
            aria-label={copy.title}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={spring.snappy}
            className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm"
          >
            <AdireHairline className="block h-[3px] w-full" />
            <div className="p-4">
              <div className="flex items-start justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#92400E]/25 bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-extrabold text-[#92400E]">
                  <Award className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{copy.badge}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setCollapsed(true)}
                  aria-expanded={true}
                  aria-label={copy.dismissLabel}
                  className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-sand hover:text-ink"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-2.5 flex items-start gap-2.5">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[#D1FAE5] text-[#065F46]">
                  <MessageCircle className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[1.05rem] font-bold leading-snug text-ink">{copy.title}</h2>
                  <p className="mt-1 text-sm leading-relaxed text-ink-soft">{copy.body}</p>
                </div>
              </div>

              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void ensurePlaybackContext()
                    startStageDemo('mamaBilikis')
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-brand px-4 py-2 text-sm font-bold text-on-brand shadow-sm transition-colors hover:bg-brand-hover"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>{copy.playDemoCta}</span>
                </button>

                {WHATSAPP_URL && (
                  <a
                    href={WHATSAPP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-line bg-sand px-4 py-2 text-sm font-bold text-ink transition-colors hover:bg-line/60"
                  >
                    <span>{copy.whatsappCta}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          </m.section>
        )}
      </AnimatePresence>
    </div>
  )
}
