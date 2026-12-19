import type { LanguageCode, ScamVerdict } from '../types/api'

export const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  yo: 'Yorùbá',
  pcm: 'Pidgin',
  en: 'English',
}

export const HERO_GREETINGS: Record<LanguageCode, { title: string; subtitle: string }> = {
  yo: {
    title: 'Ẹ káàbọ̀ sí Ìrànlọ́wọ́!',
    subtitle: 'Sọ iṣẹ́ yín tàbí ohun tí ẹ fẹ́ — màá fi òfin ìjọba Kwara ṣàyẹ̀wò fún yín.',
  },
  pcm: {
    title: 'Welcome to Iranlowo!',
    subtitle: 'Tell me your hustle or need — I go check verified Kwara State programs for you.',
  },
  en: {
    title: 'Welcome to Iranlowo',
    subtitle: 'Tell me your trade or need — I will check verified Kwara State programs for you.',
  },
}

export const SCAM_HEADLINES: Record<ScamVerdict, Record<LanguageCode, string>> = {
  SCAM_HIGH_RISK: {
    en: 'SCAM ALERT — DO NOT CLICK OR PAY',
    yo: 'ÌKÌLỌ̀ JÌBÌTÌ — Ẹ MÁ TẸ LÍǸKÌ, Ẹ MÁ SANWÓ',
    pcm: 'SCAM ALERT — NO CLICK AM, NO PAY KOBO',
  },
  SUSPICIOUS: {
    en: 'SUSPICIOUS MESSAGE — DO NOT PAY OR SHARE DATA',
    yo: 'ÌFÌRÁNṢẸ́ AFURASI — Ẹ MÁ SANWÓ TÀBÍ PÍN ÀLÀYÉ',
    pcm: 'SUSPICIOUS MESSAGE — SHINE YOUR EYE, NO PAY',
  },
  VERIFIED_OFFICIAL: {
    en: 'VERIFIED OFFICIAL KWARA PORTAL',
    yo: 'LÍǸKÌ ÌJỌBA KWARA TÓ DÁJÚ',
    pcm: 'VERIFIED OFFICIAL KWARA GOVERNMENT LINK',
  },
  UNVERIFIED_PROCEED_WITH_CAUTION: {
    en: 'UNVERIFIED — CHECK OFFICIAL KWARA PORTALS FIRST',
    yo: 'KÒ TÍÌ DÁJÚ — Ẹ ṢÀWÁRÍ LÓRÍ LÍǸKÌ ÌJỌBA KWARA',
    pcm: 'UNVERIFIED — CONFIRM ON OFFICIAL KWARA PORTAL FIRST',
  },
}

export const DEMO_PERSONAS = {
  mamaBilikis: {
    label: 'Mama Bilikis (Oja Oba Trader)',
    sessionId: 'demo_mama_bilikis_001',
    language: 'yo' as LanguageCode,
    text: 'Mo ń ta ata àti oúnjẹ ní ṣọ́ọ̀bù mi ní Ọjà Ọba ní Ilorin West fún ọdún márùn-ún báyìí. Mo ní NIN àti àkáǹtì báǹkì, ṣùgbọ́n mi ò ní CAC. Mo fẹ́ mọ̀ bóyá ìjọba Kwara ní ìrànlọ́wọ́ fún oníṣòwò bíi tèmi.',
  },
  ibrahim: {
    label: 'Ibrahim (Bursary Student)',
    sessionId: 'demo_ibrahim_002',
    language: 'en' as LanguageCode,
    text: "I am a 300-level Kwara State indigene student at a federal university in Ilorin. I have my NIN and admission letter, but I don't have KWASRRA ID yet. Can I apply for the Kwara State Bursary today?",
  },
}

export const SCAM_QUICK_SAMPLES = {
  fakeNgCares:
    'URGENT KWARA NG-CARES ₦50,000 TRADER CASH TODAY! Congratulations you are selected. Pay ₦2,500 form fee to Agent Opay 8000000000 and register at http://kwara-grant-pay.site — share to 15 WhatsApp groups to unlock alert before midnight!',
  officialKwassip:
    'Check official Kwara State trader and youth support announcements free at https://kwassip.kwarastate.gov.ng and https://www.kwaracaresformsme.com. Applications are 100% free.',
}
