import type { LanguageCode } from '../types/api'

/**
 * Localized UI chrome (NFC). Safety verdict strings stay in strings.ts and the
 * backend. NOTE: Yorùbá / Pidgin lines are drafts — native-speaker review pending.
 */
export interface PageCopy {
  title: string
  subtitle: string
}

export interface ShellCopy {
  tagline: string
  tapToSpeak: string
  composerPlaceholder: string
  uploadShortcut: string
  send: string
  scam: PageCopy
  doc: PageCopy
  pack: PageCopy
}

export const SHELL_COPY: Record<LanguageCode, ShellCopy> = {
  yo: {
    tagline: 'Olùrànlọ́wọ́ Kwara · Ọ̀fẹ́',
    tapToSpeak: 'Tẹ̀ ẹ́ láti sọ̀rọ̀',
    composerPlaceholder: 'Tàbí kọ ọ́ síbí…',
    uploadShortcut: 'Ṣàyẹ̀wò ìwé',
    send: 'Fi ránṣẹ́',
    scam: {
      title: 'Ààbò Lọ́wọ́ Ẹlẹ́tàn',
      subtitle:
        'Ẹ fi ìfiránṣẹ́ tàbí ìjápọ̀ ìrànlọ́wọ́ sí ibí — a ó fi àwọn ojúewé ìjọba Kwara tòótọ́ ṣàyẹ̀wò rẹ̀.',
    },
    doc: {
      title: 'Ṣàyẹ̀wò Ìwé Yín Kí Ẹ Tó Fi Ránṣẹ́',
      subtitle: 'A ó mú fọ́tò tí kò mọ́, orúkọ tí kò dọ́gba àti ìwé tó kù kí ẹ tó fi ránṣẹ́.',
    },
    pack: {
      title: 'Ìwé Ìmúrasílẹ̀ Mi',
      subtitle:
        'Ẹ sọ ìtàn yín ní èdè yín — a ó sọ ọ́ di àkópọ̀ Gẹ̀ẹ́sì tó péye àti àtòjọ ohun tí ẹ nílò.',
    },
  },
  pcm: {
    tagline: 'Kwara Help Guide · 100% Free',
    tapToSpeak: 'Tap to tok',
    composerPlaceholder: 'Or type am here…',
    uploadShortcut: 'Check papers',
    send: 'Send',
    scam: {
      title: 'Scam Shield',
      subtitle:
        'Paste any grant message or link — I go check am against real Kwara government sites.',
    },
    doc: {
      title: 'Check Your Papers First',
      subtitle: 'Make we catch blur photo, name wahala and missing papers before you submit.',
    },
    pack: {
      title: 'My Application Pack',
      subtitle:
        'Tell your story your way — I go turn am to correct English summary and checklist.',
    },
  },
  en: {
    tagline: 'Kwara Aid Guide · Always Free',
    tapToSpeak: 'Tap to Speak',
    composerPlaceholder: 'Or type your request…',
    uploadShortcut: 'Check documents',
    send: 'Send',
    scam: {
      title: 'Scam Shield',
      subtitle:
        'Paste any grant message or link. We check it against official Kwara State websites and known fraud patterns.',
    },
    doc: {
      title: 'Document Check',
      subtitle:
        'Catch blurry photos, mismatched names and missing documents before you submit on an official Kwara portal.',
    },
    pack: {
      title: 'My Readiness Pack',
      subtitle:
        'Turn your spoken story into a formal English summary and a verified checklist.',
    },
  },
}
