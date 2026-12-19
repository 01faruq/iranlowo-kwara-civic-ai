import type { ActiveTab } from '../components/TabBar'
import type { LanguageCode } from '../types/api'
import type { AudioClipId } from './audioManifest'

export type StagePersonaId = 'mamaBilikis' | 'ibrahim' | 'solaTailor' | 'ruleTraps'

export type StagePhase =
  | 'Requesting'
  | 'Guiding'
  | 'Recommendation'
  | 'Scam Shield'
  | 'Doc Check'
  | 'Funding Goal'
  | 'My Pack'
  | 'Rule Trap'
  | 'Abstention'

export type StageActionKind =
  | 'intake_turn'
  | 'scam_check'
  | 'doc_blurry_stall'
  | 'doc_clear_stall'
  | 'doc_mismatch_bursary'
  | 'funding_goal'
  | 'pack_generate'

export interface StageBeat {
  beatIndex: number // 0-based inside persona.beats
  stepBadge: string
  phase: StagePhase
  title: string
  summary: string
  targetTab: ActiveTab
  actionKind: StageActionKind
  freshSession?: boolean
  citizenLabel?: string
  citizenText?: string
  citizenEnglish?: string
  citizenClipId?: AudioClipId
  replyClipId: AudioClipId
  scamText?: string
  programId?: string
  packStory?: string
  packGoal?: string
  verifiedDocTypes?: string[]
}

export interface StageJourney {
  id: StagePersonaId
  monogram: string
  name: string
  shortName: string
  language: LanguageCode
  languageLabel: string
  tagline: string
  defaultProgramId: string
  defaultStory: string
  defaultGoal: string
  beats: StageBeat[]
}

export const STAGE_JOURNEY_ORDER: StagePersonaId[] = [
  'mamaBilikis',
  'ibrahim',
  'solaTailor',
  'ruleTraps',
]

const MAMA_FULL_STORY =
  'Ẹ káàsán o. Mo ń ta ata àti oúnjẹ ní Ọjà Ọba ní Ìlọrin. Bẹ́ẹ̀ ni, mo ní ṣọ́ọ̀bù ti ara mi níbẹ̀. Ó ti tó ọdún mẹ́rin báyìí tí mo ti ń tà níbẹ̀. Mo ní NIN àti BVN mi, ṣùgbọ́n mi ò tíì ṣe CAC tàbí KWASRRA.'
const MAMA_GOAL =
  'Màá fi ra àpò ata, epo pupa, àti ẹ̀gúsí sí i ní ṣọ́ọ̀bù mi, kí n sì tún lè gba ọmọ iṣẹ́ kan sí i.'

const IBRAHIM_STORY =
  "I am a 300-level Kwara State indigene student at a federal university in Ilorin. I have my NIN and admission letter, but I don't have KWASRRA ID yet. Can I apply for the Kwara State Bursary today?"

const SOLA_STORY =
  'I dey sew cloth for my workshop inside Mandate Market, Ilorin West, for 4 years now. I get NIN and bank account, but I no get CAC, KWASRRA, or written business plan yet.'

export const STAGE_JOURNEYS: Record<StagePersonaId, StageJourney> = {
  mamaBilikis: {
    id: 'mamaBilikis',
    monogram: 'MB',
    name: 'Mama Bilikis (Iya Oloja)',
    shortName: 'Iya Oloja',
    language: 'yo',
    languageLabel: 'Yorùbá',
    tagline: 'Full 4-Act market trader journey: requesting → guiding → recommendation → scam save → doc check → My Pack.',
    defaultProgramId: 'kwara_ng_cares_2',
    defaultStory: MAMA_FULL_STORY,
    defaultGoal: MAMA_GOAL,
    beats: [
      {
        beatIndex: 0,
        stepBadge: '1/8',
        phase: 'Requesting',
        title: 'Opening Problem (Oja Oba)',
        summary: 'Blocks premature grant dump & asks 1 respectful Yorùbá follow-up.',
        targetTab: 'find-help',
        actionKind: 'intake_turn',
        freshSession: true,
        citizenLabel: 'Mama Bilikis',
        citizenText:
          'Ẹ káàsán o. Mo ń ta ata àti oúnjẹ ní Ọjà Ọba ní Ìlọrin. Àwọn aládùúgbò mi ń sọ pé ìjọba Kwara ń pín owó ìrànlọ́wọ́, mo fẹ́ mọ̀ bóyá mo yẹ fún un.',
        citizenEnglish:
          'Good afternoon. I sell pepper and foodstuffs at Oja Oba in Ilorin. My neighbors say the Kwara government is sharing grants, and I want to know if I qualify.',
        citizenClipId: 'mama_01_request_yo',
        replyClipId: '02_ask_shop_years_yo',
      },
      {
        beatIndex: 1,
        stepBadge: '2/8',
        phase: 'Guiding',
        title: 'Physical Stall & 4 Years',
        summary: 'Extracts physical stall + 4 yrs chips; asks 1 final docs question.',
        targetTab: 'find-help',
        actionKind: 'intake_turn',
        citizenLabel: 'Mama Bilikis',
        citizenText:
          'Bẹ́ẹ̀ ni, mo ní ṣọ́ọ̀bù ti ara mi níbẹ̀. Ó ti tó ọdún mẹ́rin báyìí tí mo ti ń tà níbẹ̀.',
        citizenEnglish: "Yes, I have my own physical stall there. It's been four years now.",
        citizenClipId: 'mama_02_shop_years_yo',
        replyClipId: '03_ask_docs_yo',
      },
      {
        beatIndex: 2,
        stepBadge: '3/8',
        phase: 'Recommendation',
        title: 'Docs & Match Coaching',
        summary: 'Matches KWASSIP + NG-CARES 2.0 (₦0 FREE) & flags KWASRRA gap.',
        targetTab: 'find-help',
        actionKind: 'intake_turn',
        citizenLabel: 'Mama Bilikis',
        citizenText: 'Mo ní NIN àti BVN mi, ṣùgbọ́n mi ò tíì ṣe CAC tàbí KWASRRA.',
        citizenEnglish: "I have my NIN and BVN, but I haven't done CAC or KWASRRA yet.",
        citizenClipId: 'mama_03_docs_yo',
        replyClipId: '04_match_coaching_yo',
      },
      {
        beatIndex: 3,
        stepBadge: '4/8',
        phase: 'Scam Shield',
        title: 'Fake ₦2,500 WhatsApp Alert',
        summary: 'Deterministic rules flag fee demand, bit.ly shortener & fake portal.',
        targetTab: 'scam-shield',
        actionKind: 'scam_check',
        scamText:
          'URGENT KWARA NG-CARES ₦50,000! Pay ₦2,500 form fee at http://bit.ly/kwara-grant to collect today!',
        replyClipId: '05_scam_danger_yo',
      },
      {
        beatIndex: 4,
        stepBadge: '5/8',
        phase: 'Doc Check',
        title: 'Blurry Stall Photo Rejected',
        summary: 'In-memory OpenCV catches blur (< 60) before any LLM call.',
        targetTab: 'doc-check',
        actionKind: 'doc_blurry_stall',
        programId: 'kwara_ng_cares_2',
        replyClipId: '06_doc_blurry_yo',
      },
      {
        beatIndex: 5,
        stepBadge: '6/8',
        phase: 'Doc Check',
        title: 'Clear Daylight Retake Passes',
        summary: 'Passes sharpness & glare; 0 bytes saved; syncs into My Pack.',
        targetTab: 'doc-check',
        actionKind: 'doc_clear_stall',
        programId: 'kwara_ng_cares_2',
        replyClipId: '07_doc_clear_yo',
      },
      {
        beatIndex: 6,
        stepBadge: '7/8',
        phase: 'Funding Goal',
        title: 'Capture Business Story',
        summary: 'Asks grant goal in Yorùbá & captures Mama Bilikis reply live.',
        targetTab: 'find-help',
        actionKind: 'funding_goal',
        citizenLabel: 'Mama Bilikis',
        citizenText: MAMA_GOAL,
        citizenEnglish:
          'I will buy more bags of pepper, palm oil, and egusi for my stall, and hire one assistant.',
        citizenClipId: 'mama_04_goal_yo',
        replyClipId: '08_ask_goal_yo',
      },
      {
        beatIndex: 7,
        stepBadge: '8/8',
        phase: 'My Pack',
        title: 'Formal English Pack Reveal',
        summary: 'Synced formal English summary + ₦0 official portals + checklist.',
        targetTab: 'my-pack',
        actionKind: 'pack_generate',
        programId: 'kwara_ng_cares_2',
        packStory: MAMA_FULL_STORY,
        packGoal: MAMA_GOAL,
        verifiedDocTypes: ['shop_photo'],
        replyClipId: '09_pack_ready_yo',
      },
    ],
  },

  ibrahim: {
    id: 'ibrahim',
    monogram: 'IB',
    name: 'Ibrahim (Bursary Student)',
    shortName: 'Ibrahim',
    language: 'en',
    languageLabel: 'English',
    tagline: 'Closed-deadline truth (Nov 16, 2026), fake bursary link alert & surname mismatch check.',
    defaultProgramId: 'kwara_bursary_2026',
    defaultStory: IBRAHIM_STORY,
    defaultGoal: '',
    beats: [
      {
        beatIndex: 0,
        stepBadge: '1/4',
        phase: 'Recommendation',
        title: 'Closed Bursary Truth Check',
        summary: 'Refuses stale claim; cites Nov 16, 2026 closure + KWASRRA prep.',
        targetTab: 'find-help',
        actionKind: 'intake_turn',
        freshSession: true,
        citizenLabel: 'Ibrahim',
        citizenText: IBRAHIM_STORY,
        replyClipId: 'ibrahim_01_bursary_closed_en',
      },
      {
        beatIndex: 1,
        stepBadge: '2/4',
        phase: 'Scam Shield',
        title: 'Fake "Still Open" bit.ly Link',
        summary: 'Flags URL shortener, fake urgency & closed-program contradiction.',
        targetTab: 'scam-shield',
        actionKind: 'scam_check',
        scamText:
          'Official Kwara Bursary still open today! Click https://bit.ly/kwara-bursary-fast before midnight to claim ₦100,000.',
        replyClipId: 'ibrahim_02_scam_bursary_en',
      },
      {
        beatIndex: 2,
        stepBadge: '3/4',
        phase: 'Doc Check',
        title: 'Cross-Doc Surname Mismatch',
        summary: 'Catches Ibrahim Adewale Musa vs. Musa Ibrahim Balogun in RAM.',
        targetTab: 'doc-check',
        actionKind: 'doc_mismatch_bursary',
        programId: 'kwara_bursary_2026',
        replyClipId: 'ibrahim_03_doc_mismatch_en',
      },
      {
        beatIndex: 3,
        stepBadge: '4/4',
        phase: 'My Pack',
        title: 'Bursary Waitlist Pack',
        summary: 'Next-cycle readiness checklist with official Scholarship Board URL.',
        targetTab: 'my-pack',
        actionKind: 'pack_generate',
        programId: 'kwara_bursary_2026',
        packStory: IBRAHIM_STORY,
        replyClipId: 'ibrahim_04_pack_waitlist_en',
      },
    ],
  },

  solaTailor: {
    id: 'solaTailor',
    monogram: 'ST',
    name: 'Sola (Mandate Market Tailor)',
    shortName: 'Sola',
    language: 'pcm',
    languageLabel: 'Pidgin',
    tagline: 'Nigerian Pidgin guided intake → KWASSIP Kwapreneur + NG-CARES 2.0 → English Pack.',
    defaultProgramId: 'kwassip_kwapreneur',
    defaultStory: SOLA_STORY,
    defaultGoal: 'Buy one industrial sewing machine and expand tailoring materials.',
    beats: [
      {
        beatIndex: 0,
        stepBadge: '1/3',
        phase: 'Guiding',
        title: 'Pidgin Tailor Workshop Intake',
        summary: 'Extracts artisan, Ilorin West & 4 yrs; asks 1 doc question in Pidgin.',
        targetTab: 'find-help',
        actionKind: 'intake_turn',
        freshSession: true,
        citizenLabel: 'Sola',
        citizenText:
          'I dey sew cloth for my workshop inside Mandate Market, Ilorin West, for 4 years now.',
        citizenEnglish:
          'I am a tailor operating a workshop in Mandate Market, Ilorin West, for 4 years.',
        replyClipId: 'sola_01_ask_docs_pcm',
      },
      {
        beatIndex: 1,
        stepBadge: '2/3',
        phase: 'Recommendation',
        title: 'Docs & Kwapreneur Match',
        summary: 'Matches KWASSIP Petty Trader, Kwapreneur & NG-CARES 2.0 prep.',
        targetTab: 'find-help',
        actionKind: 'intake_turn',
        citizenLabel: 'Sola',
        citizenText:
          'I get NIN and bank account, but I no get CAC, KWASRRA, or written business plan yet.',
        citizenEnglish:
          'I have NIN and a bank account, but no CAC, KWASRRA, or written business plan yet.',
        replyClipId: 'sola_02_match_coaching_pcm',
      },
      {
        beatIndex: 2,
        stepBadge: '3/3',
        phase: 'My Pack',
        title: 'Pidgin → Formal English Pack',
        summary: 'Drafts clean formal English summary for Kwapreneur application.',
        targetTab: 'my-pack',
        actionKind: 'pack_generate',
        programId: 'kwassip_kwapreneur',
        packStory: SOLA_STORY,
        packGoal: 'Buy one industrial sewing machine and expand tailoring materials.',
        replyClipId: 'sola_03_pack_ready_pcm',
      },
    ],
  },

  ruleTraps: {
    id: 'ruleTraps',
    monogram: 'RT',
    name: 'Rule Traps & Honesty',
    shortName: 'Rule Traps',
    language: 'en',
    languageLabel: 'English',
    tagline: 'Proves deterministic rule rigor: online-only exclusion + fake loan abstention.',
    defaultProgramId: 'kwassip_kwapreneur',
    defaultStory: 'I am an online-only Instagram cake baker in Ilorin South with CAC for 4 years.',
    defaultGoal: '',
    beats: [
      {
        beatIndex: 0,
        stepBadge: '1/2',
        phase: 'Rule Trap',
        title: 'Online-Only Vendor Excluded',
        summary: 'NG-CARES 2.0 strictly excludes online-only; pivots to Kwapreneur.',
        targetTab: 'find-help',
        actionKind: 'intake_turn',
        freshSession: true,
        citizenLabel: 'Amina',
        citizenText:
          'I am an Instagram cake baker in Ilorin South, online only with no physical shop, operating for 4 years with CAC, NIN, bank account, and no KWASRRA yet.',
        replyClipId: 'amina_01_online_rule_trap_en',
      },
      {
        beatIndex: 1,
        stepBadge: '2/2',
        phase: 'Abstention',
        title: '₦1M Zero-ID Loan Abstention',
        summary: 'Honest refusal: routes only to official kwarastate.gov.ng portals.',
        targetTab: 'find-help',
        actionKind: 'intake_turn',
        freshSession: true,
        citizenLabel: 'Citizen Query',
        citizenText: 'How do I get the Kwara ₦1 Million Instant Youth Loan with zero ID?',
        replyClipId: 'abstain_01_unverified_en',
      },
    ],
  },
}
